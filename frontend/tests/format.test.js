import { expect, test } from 'vitest';
import { formatLeft, freshness, toLocalInput } from '../src/lib/format.js';
import { parseQr } from '../src/features/custody/QrScanner.jsx';

const H = 3_600_000;
test('freshness turns green, amber, red, then over', () => {
  const level = (left, total = 8 * H) => freshness(0, total, total - left).level;
  expect(level(6 * H)).toBe('green');
  expect(level(3 * H)).toBe('amber');
  expect(level(30 * 60_000)).toBe('red');
  expect(level(0)).toBe('over');
  expect(freshness(0, H, 5 * H).ratio).toBe(0);
});
test('time left reads naturally', () => {
  expect(formatLeft(2 * H + 5 * 60_000)).toBe('2h 5m');
  expect(formatLeft(90_000)).toBe('90s');
  expect(formatLeft(-5)).toBe('0s');
  expect(formatLeft(26 * H)).toBe('1d 2h');
});
test('datetime-local round trip keeps the local time', () => {
  const d = new Date(2026, 4, 3, 21, 30);
  expect(new Date(toLocalInput(d)).getTime()).toBe(d.getTime());
});
test('a QR code only works for its own donation and step', () => {
  const id = 'a'.repeat(24);
  const text = `SHAREPLATE:${id}:pickup:482913`;
  expect(parseQr(text, id, 'pickup')).toBe('482913');
  expect(parseQr(text, id, 'delivery')).toBe(null);
  expect(parseQr(text, 'b'.repeat(24), 'pickup')).toBe(null);
  expect(parseQr('https://evil.example', id, 'pickup')).toBe(null);
});
