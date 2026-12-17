import { Router } from 'express';
import { authenticate, notDemo, requireApproved, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { badRequest } from '../../utils/errors.js';
import { TrustEvent } from '../../models/index.js';
import { TRUST_RULES } from '../trust/service.js';
import { applyLocation, toMe } from './service.js';
import { availability, locationSchema, ngoProfile, updateMe } from './schema.js';

export const usersRouter = Router();
usersRouter.use(authenticate);

/** The language is the one thing a demo visitor may set. */
const ownProfile = (req, res, next) => (Object.keys(req.body ?? {}).every((k) => k === 'language') ? next() : notDemo(req, res, next));

usersRouter.patch('/me', ownProfile, validate({ body: updateMe }), async (req, res) => {
  const { location, ...rest } = req.valid.body;
  req.user.set(rest);
  applyLocation(req.user, location);
  await req.user.save();
  res.json({ user: toMe(req.user) });
});

usersRouter.patch('/me/ngo-profile', requireRole('ngo'), notDemo, validate({ body: ngoProfile }), async (req, res) => {
  for (const [k, v] of Object.entries(req.valid.body)) req.user.set(`ngo.${k}`, v);
  await req.user.save();
  res.json({ user: toMe(req.user) });
});

usersRouter.patch('/me/availability', requireRole('volunteer'), requireApproved, validate({ body: availability }), async (req, res) => {
  const { isAvailable, vehicle } = req.valid.body;
  if (isAvailable && !req.user.location) throw badRequest('Share your location first so we can find pickups near you', 'LOCATION_REQUIRED');
  req.user.volunteer.isAvailable = isAvailable;
  if (vehicle) req.user.volunteer.vehicle = vehicle;
  await req.user.save();
  res.json({ user: toMe(req.user) });
});

usersRouter.patch('/me/location', notDemo, validate({ body: locationSchema }), async (req, res) => {
  applyLocation(req.user, req.valid.body);
  await req.user.save();
  res.json({ user: toMe(req.user) });
});

/** The score, every change behind it, and the rules that cause changes. */
usersRouter.get('/me/trust', async (req, res) => {
  const events = await TrustEvent.find({ user: req.user._id }).sort('-createdAt').limit(50).populate('donation', 'title').lean();
  res.json({
    score: req.user.trustScore,
    events: events.map((e) => ({ id: String(e._id), reason: e.reason, delta: e.delta, scoreAfter: e.scoreAfter, donation: e.donation?.title, at: e.createdAt })),
    rules: TRUST_RULES,
  });
});
