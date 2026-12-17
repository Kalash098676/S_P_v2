import { Router } from 'express';
import { z } from 'zod';
import { countable } from '../../config/demo.js';
import { Donation, User } from '../../models/index.js';
import { authenticate, requireApproved, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { DAY } from '../../utils/time.js';
import { forecastFor } from './forecast.js';

export const insightsRouter = Router();
insightsRouter.use(authenticate);

// Share of a day's meals that falls in each part of the day (an assumption).
export const BANDS = { morning: [5, 11, 0.2], lunch: [11, 16, 0.35], evening: [16, 20, 0.1], night: [20, 5, 0.35] };
const CELL = 0.05; // about 5 km
const snap = (n) => Number((Math.round(n / CELL) * CELL).toFixed(2));

/**
 * Demand is the daily capacity of verified NGOs in a cell; supply is the
 * average servings donated there per day. Both are estimates.
 */
insightsRouter.get('/heatmap', requireRole('ngo', 'admin'), requireApproved, validate({ query: z.object({ band: z.enum(['all', ...Object.keys(BANDS)]).default('all'), days: z.coerce.number().int().min(7).max(90).default(30) }) }), async (req, res) => {
  const { band, days } = req.valid.query;
  const [from, to, share] = BANDS[band] ?? [0, 24, 1];
  const hour = { $hour: { date: '$createdAt', timezone: 'Asia/Kolkata' } };
  const inBand = from < to ? { $and: [{ $gte: [hour, from] }, { $lt: [hour, to] }] } : { $or: [{ $gte: [hour, from] }, { $lt: [hour, to] }] };
  const [donations, ngos, byHour] = await Promise.all([
    Donation.find({ createdAt: { $gte: new Date(Date.now() - days * DAY) }, status: { $ne: 'cancelled' }, $expr: inBand, ...countable() }).select('location servings').limit(20_000).lean(),
    User.find({ role: 'ngo', isActive: true, verificationStatus: 'approved', location: { $exists: true }, ...countable() }).select('location ngo.dailyCapacity').lean(),
    Donation.aggregate([{ $match: { createdAt: { $gte: new Date(Date.now() - days * DAY) }, status: { $ne: 'cancelled' }, ...countable() } }, { $group: { _id: hour, servings: { $sum: '$servings' } } }]),
  ]);
  const cells = new Map();
  const add = (coords, key, n) => {
    const [lng, lat] = coords.map(snap);
    const id = `${lng},${lat}`;
    const c = cells.get(id) ?? { lng, lat, demand: 0, supply: 0 };
    c[key] += n;
    cells.set(id, c);
  };
  for (const d of donations) add(d.location.coordinates, 'supply', d.servings / days);
  for (const n of ngos) add(n.location.coordinates, 'demand', n.ngo.dailyCapacity * share);
  const hours = new Map(byHour.map((h) => [h._id, h.servings]));
  res.json({
    cell: CELL, band, days,
    cells: [...cells.values()].map((c) => ({ lng: c.lng, lat: c.lat, demand: Math.round(c.demand), supply: Math.round(c.supply), gap: Math.round(c.demand - c.supply) })),
    hours: Array.from({ length: 24 }, (_, h) => ({ hour: h, servings: Math.round((hours.get(h) ?? 0) / days) })),
  });
});

insightsRouter.get('/forecast', requireRole('donor'), async (req, res) => {
  const list = await Donation.find({ donor: req.user._id, createdAt: { $gte: new Date(Date.now() - 57 * DAY) }, status: { $ne: 'cancelled' } }).select('createdAt servings').lean();
  res.json({ forecast: forecastFor(list, new Date(Date.now() + DAY)) });
});
