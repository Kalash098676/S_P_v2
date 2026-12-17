import { expect, test } from 'vitest';
import { publicQuery, publicRequest } from '../src/lib/publicQuery.js';

test('public queries keep trying while the server wakes up', () => {
  const waits = Array.from({ length: 8 }, (_, i) => publicQuery.retryDelay(i));
  expect(waits).toEqual([2000, 4000, 8000, 15_000, 15_000, 15_000, 15_000, 15_000]);
  expect(waits.reduce((a, b) => a + b)).toBeGreaterThan(60_000);
  expect(publicQuery.retry(7, { status: 0 })).toBe(true);
  expect(publicQuery.retry(8, { status: 0 })).toBe(false);
  expect(publicQuery.retry(0, { status: 503 })).toBe(true);
  expect(publicQuery.retry(0, { status: 404 })).toBe(false);
  expect(publicRequest.timeout).toBe(12_000);
});
