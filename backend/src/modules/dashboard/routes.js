import { Router } from 'express';
import { Complaint, Donation, ImpactRecord, Offer, User, Verification } from '../../models/index.js';
import { ACTIVE } from '../../models/Donation.js';
import { authenticate } from '../../middleware/auth.js';
import { DAY, istDay, istMonthStart } from '../../utils/time.js';
import { POPULATE, toCard } from '../donations/view.js';
import { roleFilter, totalsFor } from '../impact/service.js';
import { capacityLeft } from '../matching/service.js';

export const dashboardRouter = Router();

/** Meals per day for the last 14 days in India, with empty days as zero. */
async function dailyMeals(match, days = 14) {
  const from = new Date(Date.now() - (days - 1) * DAY);
  const rows = await ImpactRecord.aggregate([
    { $match: { ...match, createdAt: { $gte: new Date(`${istDay(from)}T00:00:00+05:30`) } } },
    { $group: { _id: { $dateToString: { date: '$createdAt', format: '%Y-%m-%d', timezone: 'Asia/Kolkata' } }, meals: { $sum: '$meals' } } },
  ]);
  const by = new Map(rows.map((r) => [r._id, r.meals]));
  return Array.from({ length: days }, (_, i) => {
    const day = istDay(new Date(from.getTime() + i * DAY));
    return { day, meals: by.get(day) ?? 0 };
  });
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
  const match = admin ? {} : roleFilter(user);
  const [total, month, series, active, activeCount, offers] = await Promise.all([
    totalsFor(match),
    totalsFor({ ...match, createdAt: { $gte: istMonthStart() } }),
    dailyMeals(match),
    Donation.find({ ...match, status: { $in: ACTIVE } }).sort('expiresAt').limit(4).populate(POPULATE),
    Donation.countDocuments({ ...match, status: { $in: ACTIVE } }),
    ['ngo', 'volunteer'].includes(user.role) ? Offer.countDocuments({ recipient: user._id, status: 'pending', expiresAt: { $gt: new Date() } }) : 0,
  ]);
  res.json({
    total, month, series, active: active.map(toCard), activeCount, offers, trustScore: user.trustScore,
    ...(user.role === 'ngo' && { capacity: { left: Math.max(0, capacityLeft(user)), daily: user.ngo.dailyCapacity } }),
    ...(admin && { admin: await adminView() }),
  });
});
