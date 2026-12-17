/** Quotes a value and stops spreadsheets from running it as a formula. */
export function csvCell(v) {
  if (v === null || v === undefined) return '';
  let s = String(v);
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}
/** The mark at the start makes Excel read Hindi correctly. */
export const toCsv = (rows) => `\uFEFF${rows.map((r) => r.map(csvCell).join(',')).join('\r\n')}\r\n`;

/** A monthly report as rows of section, item, measure and value. */
export const reportRows = (r) => [
  ['section', 'item', 'measure', 'value'],
  ...Object.entries(r.totals).map(([k, v]) => ['total', r.month, k, v]),
  ...r.daily.map((d) => ['day', d.day, 'meals', d.meals]),
  ...r.foodTypes.flatMap((f) => [['food', f.type, 'meals', f.meals], ['food', f.type, 'rescues', f.rescues]]),
  ...r.cities.flatMap((c) => [['city', c.city, 'meals', c.meals], ['city', c.city, 'rescues', c.rescues]]),
];
