import { Router } from 'express';
import { z } from 'zod';
import { countable } from '../../config/demo.js';
import { Donation, Fridge, ImpactRecord, User } from '../../models/index.js';
import { ACTIVE, BEFORE_PICKUP } from '../../models/Donation.js';
import { validate } from '../../middleware/validate.js';
import { notFound } from '../../utils/errors.js';
import { BOARD_ROLES, leaderboard, monthKey, monthReport, publicName, publicStats } from '../impact/board.js';
import { boardFilter } from '../impact/schema.js';
import { getSettings } from '../admin/settings.js';
import { roundCoords } from '../../utils/geo.js';

export const publicRouter = Router();

publicRouter.get('/stats', async (_req, res) => {
  const stats = await publicStats();
  res.set('Cache-Control', 'public, max-age=30');
  res.json(stats);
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

publicRouter.get('/leaderboard', validate({ query: z.object({ role: z.enum(BOARD_ROLES).default('donor'), ...boardFilter }) }), async (req, res) => {
  const board = await leaderboard(req.valid.query);
  res.set('Cache-Control', 'public, max-age=60');
  res.json(board);
});

const month = z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/, 'Use a month like 2026-12');
/** Monthly impact report: totals per day, food type and city, and no names. */
publicRouter.get('/report', validate({ query: z.object({ month: month.refine((m) => m <= monthKey(), 'This month has not started yet').optional() }) }), async (req, res) => {
  const report = await monthReport(req.valid.query.month ?? monthKey());
  res.set('Cache-Control', 'public, max-age=60');
  res.json(report);
});

/** Anyone holding a certificate can check it here. */
publicRouter.get('/certificates/:id', validate({ params: z.object({ id: z.string().trim().toUpperCase().max(40) }) }), async (req, res) => {
  const r = await ImpactRecord.findOne({ certificateId: req.valid.params.id, ...countable() }).populate([{ path: 'donor', select: 'name donorType' }, { path: 'ngo', select: 'name ngo.orgName' }, { path: 'volunteer', select: 'name' }]).lean();
  if (!r) throw notFound('Certificate');
  res.json({ certificate: { id: r.certificateId, meals: r.meals, kg: r.kg, co2eKg: r.co2eKg, waterL: r.waterL, city: r.city, at: r.createdAt, donor: publicName(r.donor), ngo: publicName(r.ngo), volunteer: publicName(r.volunteer) } });
});
