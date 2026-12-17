import { Router } from 'express';
import { z } from 'zod';
import { CustodyEvent, Donation, DeliveryTask, Event } from '../../models/index.js';
import { ACTIVE, BEFORE_PICKUP } from '../../models/Donation.js';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { idParam, validate } from '../../middleware/validate.js';
import { audit } from '../../services/audit.js';
import { conflict, forbidden, notFound } from '../../utils/errors.js';
import { point } from '../../utils/geo.js';
import { closeDonation, offerToNextNgo } from '../matching/service.js';
import { addTrust } from '../trust/service.js';
import { createDonation, listDonations, updateDonation } from './schema.js';
import { POPULATE, relation, toCard, toDetail } from './view.js';

export const donationsRouter = Router();
donationsRouter.use(authenticate);

export async function loadDonation(id, user) {
  const d = await Donation.findById(id).populate(POPULATE);
  if (!d) throw notFound('Donation');
  return { donation: d, rel: relation(d, user) };
}

const earlier = (a, b) => new Date(Math.min(a, b));

donationsRouter.post('/', requireRole('donor'), validate({ body: createDonation }), async (req, res) => {
  const { location, eventId, ...b } = req.valid.body;
  const event = eventId && await Event.findOne({ _id: eventId, donor: req.user._id, status: { $in: ['scheduled', 'alerted'] } });
  if (eventId && !event) throw notFound('Event');
  const d = await Donation.create({
    ...b,
    demo: req.user.demo,
    donor: req.user._id,
    event: event?._id,
    location: point(location.lng, location.lat),
    city: b.city || req.user.city,
    expiresAt: earlier(b.pickupUntil, b.safeUntil),
    statusHistory: [{ status: 'posted', by: req.user._id }],
  });
  if (event) await Event.updateOne({ _id: event._id }, { status: 'donated', donation: d._id });
  await offerToNextNgo(d._id);
  const { donation } = await loadDonation(d._id, req.user);
  res.status(201).json({ donation: await toDetail(donation, req.user) });
});

donationsRouter.get('/', validate({ query: listDonations }), async (req, res) => {
  const { scope, page, limit } = req.valid.query;
  const own = { donor: { donor: req.user._id }, ngo: { ngo: req.user._id }, volunteer: { volunteer: req.user._id }, admin: {} }[req.user.role];
  const filter = { ...own, ...(scope === 'active' && { status: { $in: ACTIVE } }), ...(scope === 'past' && { status: { $nin: ACTIVE } }) };
  const [list, total] = await Promise.all([
    Donation.find(filter).sort(scope === 'active' ? 'expiresAt' : '-createdAt').skip((page - 1) * limit).limit(limit).populate(POPULATE),
    Donation.countDocuments(filter),
  ]);
  res.json({ donations: list.map(toCard), total, page, pages: Math.ceil(total / limit) });
});

donationsRouter.get('/:id', validate({ params: idParam }), async (req, res) => {
  const { donation } = await loadDonation(req.valid.params.id, req.user);
  res.json({ donation: await toDetail(donation, req.user) });
});

donationsRouter.patch('/:id', requireRole('donor'), validate({ params: idParam, body: updateDonation }), async (req, res) => {
  const d = await Donation.findOne({ _id: req.valid.params.id, donor: req.user._id });
  if (!d) throw notFound('Donation');
  if (!['posted', 'matched'].includes(d.status)) throw conflict('An NGO has accepted this, so it can no longer be edited', 'TOO_LATE');
  d.set(req.valid.body);
  d.expiresAt = earlier(d.pickupUntil, d.safeUntil);
  await d.save();
  const { donation } = await loadDonation(d._id, req.user);
  res.json({ donation: await toDetail(donation, req.user) });
});

donationsRouter.post('/:id/cancel', validate({ params: idParam, body: z.object({ reason: z.string().trim().max(300).optional() }) }), async (req, res) => {
  const { donation, rel } = await loadDonation(req.valid.params.id, req.user);
  if (rel !== 'donor' && rel !== 'admin') throw forbidden();
  if (!BEFORE_PICKUP.includes(donation.status)) throw conflict('The food has already been collected', 'TOO_LATE');
  const committed = donation.status === 'volunteer_assigned';
  const d = await closeDonation(donation, 'cancelled', { by: req.user._id, set: { cancelReason: req.valid.body.reason } });
  if (!d) throw conflict('This donation just changed. Please refresh.', 'TOO_LATE');
  if (rel === 'admin') await audit(req, 'donation.cancel', { type: 'Donation', id: d._id, before: { status: donation.status }, after: { status: d.status, reason: req.valid.body.reason } });
  if (committed && rel === 'donor') await addTrust(donation.donor._id, 'late_cancel', d._id);
  res.json({ status: d.status });
});

donationsRouter.get('/:id/timeline', validate({ params: idParam }), async (req, res) => {
  const { donation: d, rel } = await loadDonation(req.valid.params.id, req.user);
  if (!rel) throw forbidden();
  const custody = await CustodyEvent.find({ donation: d._id }).sort('at').populate('actor', 'name ngo.orgName').lean();
  res.json({
    history: d.statusHistory.map(({ status, at, note }) => ({ status, at, note })),
    custody: custody.map((c) => ({ step: c.step, method: c.method, photo: c.photo, at: c.at, actor: c.actor?.ngo?.orgName ?? c.actor?.name })),
  });
});

/** Live route: only people on this rescue, and only while it is moving. */
donationsRouter.get('/:id/route', validate({ params: idParam }), async (req, res) => {
  const { donation: d, rel } = await loadDonation(req.valid.params.id, req.user);
  if (!rel) throw forbidden();
  const moving = ['volunteer_assigned', 'picked_up'].includes(d.status);
  const task = moving && d.task ? await DeliveryTask.findById(d.task._id).select('routePoints').lean() : null;
  res.json({ active: moving, points: (task?.routePoints ?? []).map(({ lng, lat, at }) => ({ lng, lat, at })) });
});
