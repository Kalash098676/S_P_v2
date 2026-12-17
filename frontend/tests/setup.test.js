import { expect, test } from 'vitest';
import { resolveUrl } from '../src/lib/config.js';
import { strings } from '../src/locales/index.js';

test('production builds never call localhost', () => {
  expect(resolveUrl('', true)).toMatch(/^https:\/\/.+onrender\.com$/);
  expect(resolveUrl('http://localhost:5000', true)).not.toContain('localhost');
  expect(resolveUrl('https://api.example.org/', true)).toBe('https://api.example.org');
  expect(resolveUrl('', false)).toBe('http://localhost:5000');
});

test('every string has English and Hindi', () => {
  const walk = (node, path) => {
    if (Array.isArray(node)) {
      expect(node.length, path).toBe(2);
      expect(node.every((s) => typeof s === 'string' && s.trim()), path).toBe(true);
      const vars = (s) => [...s.matchAll(/{{(\w+)}}/g)].map((m) => m[1]).sort().join();
      expect(vars(node[0]), path).toBe(vars(node[1]));
    } else for (const [k, v] of Object.entries(node)) walk(v, `${path}.${k}`);
  };
  walk(strings, 'strings');
});
