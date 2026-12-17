/** Numbers behind the leaderboard, the public stats and the monthly report. Nothing here can identify a private person. */
import { countable } from '../../config/demo.js';
import { ACTIVE } from '../../models/Donation.js';
import { DeliveryTask, Donation, ImpactRecord, User, UserBadge } from '../../models/index.js';
import { DAY, istDay, istMonthStart, MIN } from '../../utils/time.js';
import { BADGES, totalsFor } from './service.js';

const IST = 'Asia/Kolkata';
export const PERIODS = ['month', 'last', 'all'];
export const BOARD_ROLES = ['donor', 'ngo', 'volunteer'];

export const monthKey = (d = new Date()) => istDay(d).slice(0, 7);
/** First moment of the month `by` months away from "YYYY-MM". */
export function monthStart(key, by = 0) {
  const [y, m] = key.split('-').map(Number);
  const i = y * 12 + (m - 1) + by;
  return new Date(`${String(Math.floor(i / 12)).padStart(4, '0')}-${String((i % 12) + 1).padStart(2, '0')}-01T00:00:00+05:30`);
}

/** Organisations are shown by name; private people as "Asha R.". */
export const publicName = (u) => {
  if (!u) return null;
  if (u.ngo?.orgName) return u.ngo.orgName;
  if (u.donorType && u.donorType !== 'individual') return u.name;
  const [first, ...rest] = u.name.trim().split(/\s+/);
  return rest.length ? `${first} ${[...rest.at(-1)][0]}.` : first;
};

/** Meals per day in India from one date to another, with empty days as zero. */
export async function dailyMeals(match, from, to = new Date()) {
  const rows = await ImpactRecord.aggregate([
    { $match: { ...match, createdAt: { $gte: new Date(`${istDay(from)}T00:00:00+05:30`), $lte: to } } },
    { $group: { _id: { $dateToString: { date: '$createdAt', format: '%Y-%m-%d', timezone: IST } }, meals: { $sum: '$meals' } } },
  ]);
  const by = new Map(rows.map((r) => [r._id, r.meals]));
  const out = [];
  for (let t = new Date(`${istDay(from)}T12:00:00+05:30`).getTime(); istDay(new Date(t)) <= istDay(to); t += DAY) {
    const day = istDay(new Date(t));
    out.push({ day, meals: by.get(day) ?? 0 });
  }
  return out;
}
export const lastDays = (match, days = 30) => dailyMeals(match, new Date(Date.now() - (days - 1) * DAY));

/** Change in percent, or null when there was nothing to compare with. */
export const percent = (now, before) => (before > 0 ? Math.round(((now - before) / before) * 100) : null);
const changes = (now, before, keys) => Object.fromEntries(keys.map((k) => [k, percent(now[k], before[k])]));

/**
 * A month and the part of the month before it that is fair to compare with:
 * on the 17th, the first 17 days of the previous month, not all of it.
 */
export function monthWindows(key, now = new Date()) {
  const [from, next, previous] = [monthStart(key), monthStart(key, 1), monthStart(key, -1)];
  const running = now < next;
  return {
    running,
    now: { $gte: from, $lt: running ? new Date(now.getTime() + 1) : next },
    before: { $gte: previous, $lt: running ? new Date(Math.min(from, previous.getTime() + (now - from))) : from },
  };
}

/** Totals and how they moved against the same days last month. */
export async function publicStats(now = new Date()) {
  const base = countable();
  const w = monthWindows(monthKey(now), now);
  const monthAgo = w.before.$lt;
  const members = (role, extra) => User.countDocuments({ role, verificationStatus: 'approved', isActive: true, ...extra, ...base });
  const [today, total, month, before, activeRescues, activeBefore, ngos, volunteers, ngosBefore, volunteersBefore, series] = await Promise.all([
    totalsFor({ createdAt: { $gte: new Date(`${istDay(now)}T00:00:00+05:30`) }, ...base }), totalsFor(base),
    totalsFor({ createdAt: w.now, ...base }), totalsFor({ createdAt: w.before, ...base }),
    Donation.countDocuments({ status: { $in: ACTIVE }, ...base }),
    Donation.countDocuments({ createdAt: { $lte: monthAgo }, $or: [{ status: { $in: ACTIVE } }, { statusHistory: { $elemMatch: { status: { $in: ['completed', 'expired', 'cancelled'] }, at: { $gt: monthAgo } } } }], ...base }),
    members('ngo'), members('volunteer'), members('ngo', { createdAt: { $lte: monthAgo } }), members('volunteer', { createdAt: { $lte: monthAgo } }),
    lastDays(base),
  ]);
  const short = ({ meals, kg, co2eKg }) => ({ meals, kg, co2eKg });
  return {
    today: short(today), total: short(total), activeRescues, ngos, volunteers, series,
    change: { ...changes(month, before, ['meals', 'kg', 'co2eKg']), activeRescues: percent(activeRescues, activeBefore), ngos: percent(ngos, ngosBefore), volunteers: percent(volunteers, volunteersBefore) },
  };
}

const periodRange = (period, now) => {
  const key = monthKey(now);
  if (period === 'month') return { $gte: monthStart(key), $lte: now };
  if (period === 'last') return { $gte: monthStart(key, -1), $lt: monthStart(key) };
  return { $lte: now };
};

/** Everyone with a rescue in the range, best first. Equal totals keep a fixed order. */
async function ranking(role, createdAt, city) {
  return ImpactRecord.aggregate([
    { $match: { createdAt, [role]: { $ne: null }, ...(city && { city }), ...countable() } },
    { $group: { _id: `$${role}`, meals: { $sum: '$meals' }, rescues: { $sum: 1 } } },
    { $lookup: { from: User.collection.name, localField: '_id', foreignField: '_id', pipeline: [{ $project: { name: 1, donorType: 1, city: 1, isActive: 1, 'ngo.orgName': 1 } }], as: 'user' } },
    { $unwind: '$user' },
    { $match: { 'user.isActive': true } },
    { $sort: { meals: -1, _id: 1 } },
  ]);
}

const cityTotals = (createdAt, limit) => ImpactRecord.aggregate([
  { $match: { createdAt, city: { $nin: [null, ''] }, ...countable() } },
  { $group: { _id: '$city', meals: { $sum: '$meals' }, rescues: { $sum: 1 } } },
  { $sort: { meals: -1, _id: 1 } },
  ...(limit ? [{ $limit: limit }] : []),
  { $project: { _id: 0, city: '$_id', meals: 1, rescues: 1 } },
]);

export async function leaderboard({ role, period, city, limit = 20 }, now = new Date()) {
  const range = periodRange(period, now);
  const weekAgo = new Date(now.getTime() - 7 * DAY);
  // A finished month no longer moves, and in its first week a month has no earlier order.
  const moves = period !== 'last' && !(range.$gte > weekAgo);
  const [all, earlier, topCities, cities, latest] = await Promise.all([
    ranking(role, range, city),
    moves ? ranking(role, { ...range, $lte: weekAgo }, city) : [],
    cityTotals(range, 6),
    ImpactRecord.distinct('city', countable()),
    ImpactRecord.findOne({ createdAt: range, ...countable() }).sort('-createdAt').select('createdAt').lean(),
  ]);
  const rows = all.slice(0, limit);
  const was = new Map(earlier.map((r, i) => [String(r._id), i + 1]));
  const order = BADGES.map((b) => b.id);
  const owned = await UserBadge.find({ user: { $in: rows.map((r) => r._id) } }).lean();
  return {
    role, period, city: city ?? null, month: monthKey(period === 'last' ? new Date(monthStart(monthKey(now)).getTime() - DAY) : now),
    resetsAt: monthStart(monthKey(now), 1), updatedAt: latest?.createdAt ?? null, people: all.length,
    rows: rows.map((r, i) => {
      const old = was.get(String(r._id));
      return {
        rank: i + 1, name: publicName(r.user), city: r.user.city, meals: r.meals, rescues: r.rescues,
        badges: owned.filter((b) => String(b.user) === String(r._id)).map((b) => b.badge).sort((a, b) => order.indexOf(a) - order.indexOf(b)),
        change: old ? old - (i + 1) : null, isNew: earlier.length > 0 && !old,
      };
    }),
    topCities, cities: cities.filter(Boolean).sort((a, b) => a.localeCompare(b)),
  };
}

/** Where one member stands on the same board. */
export async function positionOf(user, { period, city }, now = new Date()) {
  const all = await ranking(user.role, periodRange(period, now), city);
  const i = all.findIndex((r) => String(r._id) === String(user._id));
  const ahead = i > 0 ? all[i - 1] : i < 0 ? all.at(-1) : null;
  const meals = i < 0 ? 0 : all[i].meals;
  return { role: user.role, rank: i < 0 ? null : i + 1, people: all.length, meals, rescues: i < 0 ? 0 : all[i].rescues, toNext: ahead ? ahead.meals - meals + 1 : null };
}

/** One month for the public impact report. */
export async function monthReport(key, now = new Date()) {
  const w = monthWindows(key, now);
  const match = { createdAt: w.now, ...countable() };
  const [totals, before, daily, foods, cities, hours, fastest, people, first, latest] = await Promise.all([
    totalsFor(match), totalsFor({ createdAt: w.before, ...countable() }),
    dailyMeals(countable(), w.now.$gte, new Date(w.now.$lt.getTime() - 1)),
    ImpactRecord.aggregate([
      { $match: match },
      { $lookup: { from: Donation.collection.name, localField: 'donation', foreignField: '_id', pipeline: [{ $project: { foodType: 1 } }], as: 'd' } },
      { $unwind: '$d' },
      { $group: { _id: '$d.foodType', meals: { $sum: '$meals' }, rescues: { $sum: 1 } } },
    ]),
    cityTotals(w.now),
    ImpactRecord.aggregate([
      { $match: match },
      { $lookup: { from: Donation.collection.name, localField: 'donation', foreignField: '_id', pipeline: [{ $project: { createdAt: 1 } }], as: 'd' } },
      { $unwind: '$d' },
      { $group: { _id: { $hour: { date: '$d.createdAt', timezone: IST } }, rescues: { $sum: 1 } } },
      { $sort: { rescues: -1, _id: 1 } }, { $limit: 1 },
    ]),
    // From posting the food to handing it to the volunteer.
    ImpactRecord.aggregate([
      { $match: match },
      { $lookup: { from: DeliveryTask.collection.name, localField: 'donation', foreignField: 'donation', pipeline: [{ $match: { pickedUpAt: { $ne: null } } }, { $project: { pickedUpAt: 1 } }], as: 't' } },
      { $unwind: '$t' },
      { $lookup: { from: Donation.collection.name, localField: 'donation', foreignField: '_id', pipeline: [{ $project: { createdAt: 1 } }], as: 'd' } },
      { $unwind: '$d' },
      { $project: { city: 1, ms: { $subtract: ['$t.pickedUpAt', '$d.createdAt'] } } },
      { $match: { ms: { $gt: 0 } } }, { $sort: { ms: 1 } }, { $limit: 1 },
    ]),
    Promise.all(BOARD_ROLES.map((r) => ImpactRecord.distinct(r, { ...match, [r]: { $ne: null } }))),
    ImpactRecord.findOne(countable()).sort('createdAt').select('createdAt').lean(),
    ImpactRecord.findOne(match).sort('-createdAt').select('createdAt').lean(),
  ]);
  const months = [];
  const oldest = first ? monthKey(first.createdAt) : monthKey(now);
  for (let i = 0; i < 36; i += 1) {
    const m = monthKey(monthStart(monthKey(now), -i));
    if (m < oldest) break;
    months.push(m);
  }
  const rounded = { ...totals, kg: Math.round(totals.kg * 10) / 10, co2eKg: Math.round(totals.co2eKg * 10) / 10 };
  return {
    month: key, running: w.running, months, updatedAt: latest?.createdAt ?? null,
    totals: { ...rounded, donors: people[0].length, ngos: people[1].length, volunteers: people[2].length },
    change: changes(totals, before, ['meals', 'kg', 'co2eKg', 'waterL', 'rescues']),
    daily,
    foodTypes: ['veg', 'egg', 'nonveg'].map((type) => foods.find((f) => f._id === type)).filter(Boolean).map((f) => ({ type: f._id, meals: f.meals, rescues: f.rescues })),
    cities,
    highlights: {
      fastestPickup: fastest[0] ? { minutes: Math.max(1, Math.round(fastest[0].ms / MIN)), city: fastest[0].city ?? null } : null,
      busiestHour: hours[0] ? { hour: hours[0]._id, rescues: hours[0].rescues } : null,
      topCity: cities[0] ?? null,
    },
  };
}
