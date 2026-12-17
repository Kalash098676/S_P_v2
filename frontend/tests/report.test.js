import { expect, test } from 'vitest';
import { initials } from '../src/features/landing/boardBits.jsx';
import { csvCell, reportRows, toCsv } from '../src/lib/csv.js';
import { timeLeft } from '../src/lib/format.js';

test('CSV cells are quoted and can never run as a formula', () => {
  expect(csvCell('Delhi, "NCR"')).toBe('"Delhi, ""NCR"""');
  expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');
  expect(csvCell(-5)).toBe('-5');
  expect(csvCell(null)).toBe('');
});
test('a report becomes one table that Excel opens in Hindi too', () => {
  const rows = reportRows({ month: '2026-12', totals: { meals: 30 }, daily: [{ day: '2026-12-01', meals: 30 }], foodTypes: [{ type: 'veg', meals: 30, rescues: 1 }], cities: [{ city: 'दिल्ली', meals: 30, rescues: 1 }] });
  expect(rows).toHaveLength(7);
  expect(new Set(rows.map((r) => r.length))).toEqual(new Set([4]));
  expect(toCsv(rows).startsWith('\uFEFFsection,item,measure,value\r\ntotal,2026-12,meals,30')).toBe(true);
});
test('the countdown shows days, then hours, and never goes below zero', () => {
  const now = Date.UTC(2026, 11, 18);
  expect(timeLeft(now + (13 * 24 + 4) * 3_600_000, now)).toMatchObject({ d: 13, h: 4, key: 'resetsDays' });
  expect(timeLeft(now + 90 * 60_000, now)).toMatchObject({ h: 1, m: 30, key: 'resetsHours' });
  expect(timeLeft(now - 1, now)).toMatchObject({ d: 0, h: 0, m: 0 });
});
test('initials come from the first two words, in Hindi too', () => {
  expect(initials('Saffron Kitchen Delhi')).toBe('SK');
  expect(initials('Asha R.')).toBe('AR');
  expect(initials('आशा')).toBe('आ');
});
