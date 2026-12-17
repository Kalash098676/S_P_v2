import { Router } from 'express';
import { z } from 'zod';
import { ImpactRecord, UserBadge } from '../../models/index.js';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { notFound } from '../../utils/errors.js';
import { istMonthStart } from '../../utils/time.js';
import { positionOf } from './board.js';
import { boardFilter } from './schema.js';
import { BADGES, roleFilter, totalsFor } from './service.js';

export const impactRouter = Router();
impactRouter.use(authenticate, requireRole('donor', 'ngo', 'volunteer'));

const record = (r) => ({ certificateId: r.certificateId, title: r.donation?.title, meals: r.meals, kg: r.kg, co2eKg: r.co2eKg, waterL: r.waterL, city: r.city, at: r.createdAt });

impactRouter.get('/me', async (req, res) => {
  const match = roleFilter(req.user);
  const [total, month, records] = await Promise.all([
    totalsFor(match), totalsFor({ ...match, createdAt: { $gte: istMonthStart() } }),
    ImpactRecord.find(match).sort('-createdAt').limit(20).populate('donation', 'title').lean(),
  ]);
  res.json({ total, month, records: records.map(record) });
});

/** The signed-in member's own place on the public leaderboard. */
impactRouter.get('/position', validate({ query: z.object(boardFilter) }), async (req, res) => {
  res.json({ position: await positionOf(req.user, req.valid.query) });
});

impactRouter.get('/badges', async (req, res) => {
  const [total, owned] = await Promise.all([totalsFor(roleFilter(req.user)), UserBadge.find({ user: req.user._id }).lean()]);
  const at = new Map(owned.map((b) => [b.badge, b.awardedAt]));
  res.json({ badges: BADGES.map((b) => ({ id: b.id, goal: b.goal, field: b.field, progress: Math.min(b.goal, Math.round(total[b.field])), earnedAt: at.get(b.id) ?? null })) });
});

/** Certificate data for someone who took part, with their own full name. */
impactRouter.get('/certificates/:id', validate({ params: z.object({ id: z.string().regex(/^SP-[A-F0-9]{12}$/) }) }), async (req, res) => {
  const r = await ImpactRecord.findOne({ certificateId: req.valid.params.id, ...roleFilter(req.user) }).populate('donation', 'title').lean();
  if (!r) throw notFound('Certificate');
  res.json({ certificate: { ...record(r), name: req.user.ngo?.orgName ?? req.user.name, role: req.user.role } });
});
