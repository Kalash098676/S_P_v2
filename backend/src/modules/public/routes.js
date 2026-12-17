import { Router } from 'express';
import { z } from 'zod';
import { countable } from '../../config/demo.js';
import { Donation, Fridge, ImpactRecord, User } from '../../models/index.js';
import { ACTIVE, BEFORE_PICKUP } from '../../models/Donation.js';
import { validate } from '../../middleware/validate.js';
import { notFound } from '../../utils/errors.js';
import { istDay, istDayStart, istMonthStart } from '../../utils/time.js';
import { getSettings } from '../admin/settings.js';
import { roundCoords } from '../../utils/geo.js';

export const publicRouter = Router();

const sum = async (match) => {
  const [r] = await ImpactRecord.aggregate([
    { $match: { ...match, ...countable() } },
    { $group: { _id: null, meals: { $sum: '$meals' }, kg: { $sum: '$kg' }, co2eKg: { $sum: '$co2eKg' } } },
  ]);
  return { meals: r?.meals ?? 0, kg: r?.kg ?? 0, co2eKg: r?.co2eKg ?? 0 };
};

publicRouter.get('/stats', async (_req, res) => {
  const [today, total, activeRescues, ngos, volunteers] = await Promise.all([
    sum({ createdAt: { $gte: istDayStart() } }),
    sum({}),
    Donation.countDocuments({ status: { $in: ACTIVE }, ...countable() }),
    User.countDocuments({ role: 'ngo', verificationStatus: 'approved', isActive: true, ...countable() }),
    User.countDocuments({ role: 'volunteer', verificationStatus: 'approved', isActive: true, ...countable() }),
  ]);
  res.set('Cache-Control', 'public, max-age=30');
  res.json({ today, total, activeRescues, ngos, volunteers });
});

/** Points for the 3D globe: rounded coordinates and status only. */
publicRouter.get('/live-points', async (_req, res) => {
  const list = await Donation.find({ status: { $in: ACTIVE }, ...countable() }).sort('-createdAt').limit(150).select('location status').lean();
  res.set('Cache-Control', 'public, max-age=30');
  res.json({
    points: list.map((d) => {
      const [lng, lat] = roundCoords(d.location.coordinates);
      return { lng, lat, status: d.status };
    }),
  });
});

/** Organisations are shown by name; private people as "Asha R.". */
const publicName = (u) => {
  if (!u) return null;
  if (u.ngo?.orgName) return u.ngo.orgName;
  if (u.donorType && u.donorType !== 'individual') return u.name;
  const [first, ...rest] = u.name.trim().split(/\s+/);
  return rest.length ? `${first} ${[...rest.at(-1)][0]}.` : first;
};

/** Live Rescue Map. Rounded places, no ids, names of people or addresses. */
publicRouter.get('/map', async (_req, res) => {
  const [donations, ngos, fridges, { urgentMinutes }] = await Promise.all([
    Donation.find({ status: { $in: ACTIVE }, ...countable() }).sort('expiresAt').limit(300).select('location status servings foodType expiresAt').lean(),
    User.find({ role: 'ngo', isActive: true, verificationStatus: 'approved', location: { $exists: true }, ...countable() }).limit(500).select('ngo.orgName city location').lean(),
    Fridge.find({ isActive: true, ...countable() }).limit(500).select('name address location status').lean(),
    getSettings(),
  ]);
  const at = (p) => { const [lng, lat] = roundCoords(p.coordinates); return { lng, lat }; };
  res.set('Cache-Control', 'public, max-age=20');
  res.json({
    donations: donations.map((d) => ({ ...at(d.location), status: d.status, servings: d.servings, foodType: d.foodType, urgent: BEFORE_PICKUP.includes(d.status) && d.expiresAt - Date.now() < urgentMinutes * 60_000 })),
    ngos: ngos.map((n) => ({ ...at(n.location), name: n.ngo?.orgName, city: n.city })),
    // Fridges are public places, so their exact spot is the useful part.
    fridges: fridges.map((f) => ({ lng: f.location.coordinates[0], lat: f.location.coordinates[1], name: f.name, address: f.address, status: f.status })),
  });
});

publicRouter.get('/leaderboard', validate({ query: z.object({ role: z.enum(['donor', 'ngo', 'volunteer']).default('donor') }) }), async (req, res) => {
  const { role } = req.valid.query;
  const rows = await ImpactRecord.aggregate([
    { $match: { createdAt: { $gte: istMonthStart() }, [role]: { $ne: null }, ...countable() } },
    { $group: { _id: `$${role}`, meals: { $sum: '$meals' }, rescues: { $sum: 1 } } },
    { $sort: { meals: -1, _id: 1 } },
    { $limit: 10 },
    { $lookup: { from: User.collection.name, localField: '_id', foreignField: '_id', as: 'user' } },
    { $unwind: '$user' },
    { $match: { 'user.isActive': true } },
  ]);
  res.set('Cache-Control', 'public, max-age=60');
  res.json({ role, month: istDay().slice(0, 7), rows: rows.map((r) => ({ name: publicName(r.user), city: r.user.city, meals: r.meals, rescues: r.rescues })) });
});

/** Anyone holding a certificate can check it here. */
publicRouter.get('/certificates/:id', validate({ params: z.object({ id: z.string().trim().toUpperCase().max(40) }) }), async (req, res) => {
  const r = await ImpactRecord.findOne({ certificateId: req.valid.params.id, ...countable() }).populate([{ path: 'donor', select: 'name donorType' }, { path: 'ngo', select: 'name ngo.orgName' }, { path: 'volunteer', select: 'name' }]).lean();
  if (!r) throw notFound('Certificate');
  res.json({ certificate: { id: r.certificateId, meals: r.meals, kg: r.kg, co2eKg: r.co2eKg, waterL: r.waterL, city: r.city, at: r.createdAt, donor: publicName(r.donor), ngo: publicName(r.ngo), volunteer: publicName(r.volunteer) } });
});
