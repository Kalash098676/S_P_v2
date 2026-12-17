const loc = (lang) => (lang === 'hi' ? 'hi-IN' : 'en-IN');

export function formatWhen(date, lang = 'en') {
  const d = new Date(date);
  const time = d.toLocaleTimeString(loc(lang), { hour: 'numeric', minute: '2-digit' });
  if (d.toDateString() === new Date().toDateString()) return time;
  return `${d.toLocaleDateString(loc(lang), { day: 'numeric', month: 'short' })}, ${time}`;
}
export const formatDate = (date, lang = 'en') => new Date(date).toLocaleDateString(loc(lang), { day: 'numeric', month: 'short', year: 'numeric' });

/** "2026-12" becomes "December 2026". */
export const formatMonth = (key, lang = 'en') => new Date(`${key}-15T12:00:00`).toLocaleDateString(loc(lang), { month: 'long', year: 'numeric' });
/** 20 becomes "8 pm to 9 pm". */
export function formatHour(hour, lang = 'en') {
  const at = (h) => new Date(2026, 0, 1, h % 24).toLocaleTimeString(loc(lang), { hour: 'numeric' });
  return `${at(hour)} – ${at(hour + 1)}`;
}
/** Days and hours until a date, or hours and minutes on the last day. */
export function timeLeft(to, now = Date.now()) {
  const m = Math.max(0, Math.floor((new Date(to) - now) / 60_000));
  const [d, h] = [Math.floor(m / 1440), Math.floor((m % 1440) / 60)];
  return { d, h, m: m % 60, key: d ? 'resetsDays' : 'resetsHours' };
}

/** 7,500,000 ms becomes "2h 5m"; under two minutes it shows seconds. */
export function formatLeft(ms, lang = 'en') {
  const u = lang === 'hi' ? { d: ' दिन', h: ' घं', m: ' मि', s: ' से' } : { d: 'd', h: 'h', m: 'm', s: 's' };
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s < 120) return `${s}${u.s}`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}${u.m}`;
  const h = Math.floor(m / 60);
  if (h < 24) return m % 60 ? `${h}${u.h} ${m % 60}${u.m}` : `${h}${u.h}`;
  return h % 24 ? `${Math.floor(h / 24)}${u.d} ${h % 24}${u.h}` : `${Math.floor(h / 24)}${u.d}`;
}

export function formatAgo(date, lang = 'en') {
  const s = (new Date(date) - Date.now()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(loc(lang), { numeric: 'auto' });
  for (const [unit, size] of [['day', 86400], ['hour', 3600], ['minute', 60]]) if (Math.abs(s) >= size) return rtf.format(Math.round(s / size), unit);
  return rtf.format(0, 'minute');
}

/** Freshness level from the share of time left. Under 45 minutes is always red. */
export function freshness(createdAt, expiresAt, now = Date.now()) {
  const left = new Date(expiresAt) - now;
  const total = Math.max(new Date(expiresAt) - new Date(createdAt), 1);
  const ratio = Math.max(0, Math.min(1, left / total));
  const level = left <= 0 ? 'over' : left < 45 * 60_000 || ratio < 0.2 ? 'red' : left < 2 * 3_600_000 || ratio < 0.5 ? 'amber' : 'green';
  return { left, ratio, level };
}

/** Date to the value a datetime-local input expects, in local time. */
export function toLocalInput(date) {
  const d = new Date(date);
  return new Date(d - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
