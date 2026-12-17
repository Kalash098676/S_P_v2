import { Router } from 'express';
import { Complaint, Donation, ImpactRecord, Offer, User, Verification } from '../../models/index.js';
import { ACTIVE } from '../../models/Donation.js';
import { authenticate } from '../../middleware/auth.js';
import { DAY } from '../../utils/time.js';
import { POPULATE, toCard } from '../donations/view.js';
import { lastDays, monthKey, monthWindows, percent } from '../impact/board.js';
import { roleFilter, totalsFor } from '../impact/service.js';
import { capacityLeft } from '../matching/service.js';

export const dashboardRouter = Router();

const TIMELINE = 6;
/** The latest steps of these rescues, newest first. */
async function recentSteps(match) {
  const list = await Donation.find(match).sort('-updatedAt').limit(TIMELINE).select('title statusHistory').lean();
  return list.flatMap((d) => d.statusHistory.map((h) => ({ donationId: String(d._id), title: d.title, status: h.status, at: h.at })))
    .sort((a, b) => b.at - a.at).slice(0, TIMELINE);
}

/** The parts every dashboard has, for one person, a whole role or everyone. */
async function overview(match, now = new Date()) {
  const w = monthWindows(monthKey(now), now);
  const [total, month, before, series, active, activeCount, recent] = await Promise.all([
    totalsFor(match), totalsFor({ ...match, createdAt: w.now }), totalsFor({ ...match, createdAt: w.before }), lastDays(match),
    Donation.find({ ...match, status: { $in: ACTIVE } }).sort('expiresAt').limit(4).populate(POPULATE),
    Donation.countDocuments({ ...match, status: { $in: ACTIVE } }), recentSteps(match),
  ]);
  const change = Object.fromEntries(['meals', 'kg', 'co2eKg', 'rescues'].map((k) => [k, percent(month[k], before[k])]));
  return { total, month, change, series, active: active.map(toCard), activeCount, recent };
}

/** One role's dashboard with everyone of that role added together, so no account has to be opened. */
export async function rolePreview(role) {
  const members = { role, isActive: true, ...(role !== 'donor' && { verificationStatus: 'approved' }) };
  const [data, count, list, offers] = await Promise.all([
    overview({ [role]: { $ne: null } }),
    User.countDocuments(members),
    User.find(members).select('trustScore ngo').lean(),
    role === 'donor' ? 0 : Offer.countDocuments({ kind: role, status: 'pending', expiresAt: { $gt: new Date() } }),
  ]);
  const add = (f) => list.reduce((n, u) => n + f(u), 0);
  return {
    ...data, offers, members: count, trustScore: list.length ? Math.round(add((u) => u.trustScore) / list.length) : 0,
    ...(role === 'ngo' && { capacity: { left: add((u) => Math.max(0, capacityLeft(u))), daily: add((u) => u.ngo.dailyCapacity) } }),
  };
}

async function adminView() {
  const [pendingVerifications, openComplaints, byStatus, users, cities] = await Promise.all([
    Verification.countDocuments({ status: 'pending' }),
    Complaint.countDocuments({ status: { $in: ['open', 'investigating'] } }),
    Donation.aggregate([{ $match: { createdAt: { $gte: new Date(Date.now() - 30 * DAY) } } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    User.aggregate([{ $match: { role: { $ne: 'admin' } } }, { $group: { _id: '$role', count: { $sum: 1 } } }]),
    ImpactRecord.aggregate([{ $match: { createdAt: { $gte: new Date(Date.now() - 30 * DAY) }, city: { $ne: null } } }, { $group: { _id: '$city', meals: { $sum: '$meals' } } }, { $sort: { meals: -1 } }, { $limit: 8 }]),
  ]);
  return {
    pendingVerifications, openComplaints,
    byStatus: byStatus.map((s) => ({ status: s._id, count: s.count })),
    users: Object.fromEntries(users.map((u) => [u._id, u.count])),
    cities: cities.map((c) => ({ city: c._id, meals: c.meals })),
  };
}

dashboardRouter.get('/', authenticate, async (req, res) => {
  const { user } = req;
  const admin = user.role === 'admin';
  const [data, offers] = await Promise.all([
    overview(admin ? {} : roleFilter(user)),
    ['ngo', 'volunteer'].includes(user.role) ? Offer.countDocuments({ recipient: user._id, status: 'pending', expiresAt: { $gt: new Date() } }) : 0,
  ]);
  res.json({
    ...data, offers, trustScore: user.trustScore,
    ...(user.role === 'ngo' && { capacity: { left: Math.max(0, capacityLeft(user)), daily: user.ngo.dailyCapacity } }),
    ...(admin && { admin: await adminView() }),
  });
});
