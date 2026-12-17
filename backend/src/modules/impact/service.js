import crypto from 'node:crypto';
import { ImpactRecord, UserBadge } from '../../models/index.js';
import { getSettings } from '../admin/settings.js';
import { notify } from '../notifications/service.js';

export const BADGES = [
  { id: 'first_rescue', field: 'rescues', goal: 1 },
  { id: 'rescues_5', field: 'rescues', goal: 5 },
  { id: 'rescues_25', field: 'rescues', goal: 25 },
  { id: 'meals_100', field: 'meals', goal: 100 },
  { id: 'meals_500', field: 'meals', goal: 500 },
  { id: 'meals_2500', field: 'meals', goal: 2500 },
  { id: 'co2_100', field: 'co2eKg', goal: 100 },
];

export const roleFilter = (user) => ({ [user.role]: user._id });

export async function totalsFor(match) {
  const [r] = await ImpactRecord.aggregate([
    { $match: match },
    { $group: { _id: null, rescues: { $sum: 1 }, meals: { $sum: '$meals' }, kg: { $sum: '$kg' }, co2eKg: { $sum: '$co2eKg' }, waterL: { $sum: '$waterL' } } },
  ]);
  return { rescues: r?.rescues ?? 0, meals: r?.meals ?? 0, kg: r?.kg ?? 0, co2eKg: r?.co2eKg ?? 0, waterL: r?.waterL ?? 0 };
}

async function awardBadges(userId, role) {
  const [totals, owned] = await Promise.all([totalsFor({ [role]: userId }), UserBadge.find({ user: userId }).distinct('badge')]);
  for (const b of BADGES.filter((x) => totals[x.field] >= x.goal && !owned.includes(x.id))) {
    try {
      await UserBadge.create({ user: userId, badge: b.id });
      await notify(userId, 'badge_earned', { badge: b.id }, '/app/impact');
    } catch (err) {
      if (err.code !== 11000) throw err;
    }
  }
}

const round = (n) => Math.round(n * 10) / 10;
/** What one rescue saved. The only place these numbers are worked out. */
export const impactOf = (d, { co2ePerKg, waterLPerKg }) => ({
  meals: d.servings, kg: d.quantityKg, co2eKg: round(d.quantityKg * co2ePerKg), waterL: Math.round(d.quantityKg * waterLPerKg),
});
export const newCertificateId = () => `SP-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;

export async function recordImpact(d) {
  const record = await ImpactRecord.create({
    demo: d.demo, donation: d._id, donor: d.donor, ngo: d.ngo, volunteer: d.volunteer, city: d.city,
    ...impactOf(d, await getSettings()),
    certificateId: newCertificateId(),
  });
  for (const role of ['donor', 'ngo', 'volunteer']) if (d[role]) await awardBadges(d[role], role);
  return record;
}
