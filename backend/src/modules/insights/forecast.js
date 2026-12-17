import { DAY, istDay } from '../../utils/time.js';

const weekday = (day) => new Date(`${day}T00:00:00Z`).getUTCDay();

/**
 * Expected surplus for one day from a donor's own history.
 * Same weekday counts double; needs at least 4 donation days to say anything.
 */
export function forecastFor(donations, target, windowDays = 56) {
  const totals = new Map();
  for (const d of donations) totals.set(istDay(d.createdAt), (totals.get(istDay(d.createdAt)) ?? 0) + d.servings);
  if (totals.size < 4) return null;
  const first = [...totals.keys()].sort()[0];
  const history = [];
  for (let i = 1; i <= windowDays; i += 1) {
    const day = istDay(new Date(target.getTime() - i * DAY));
    if (day < first) break;
    if (day <= istDay()) history.push({ day, servings: totals.get(day) ?? 0 });
  }
  const same = history.filter((h) => weekday(h.day) === weekday(istDay(target)));
  const avg = (a) => (a.length ? a.reduce((s, h) => s + h.servings, 0) / a.length : 0);
  const gave = (a) => a.filter((h) => h.servings > 0);
  const mix = (fn) => (same.length ? (2 * fn(same) + fn(history)) / 3 : fn(history));
  const meals = mix((a) => avg(gave(a).length ? gave(a) : gave(history)));
  const chance = mix((a) => gave(a).length / Math.max(1, a.length));
  return { day: istDay(target), meals: Math.max(5, Math.round(meals / 5) * 5), chance: Math.round(chance * 100), basis: { sameWeekday: same.length, gaveOnWeekday: gave(same).length, days: history.length } };
}
