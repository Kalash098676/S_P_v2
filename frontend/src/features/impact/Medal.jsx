import { cn } from '@/lib/utils.js';

/** Same goals as BADGES in backend/src/modules/impact/service.js, lowest first. */
export const BADGES = [
  { id: 'first_rescue', field: 'rescues', goal: 1, tier: 1 }, { id: 'rescues_5', field: 'rescues', goal: 5, tier: 2 }, { id: 'rescues_25', field: 'rescues', goal: 25, tier: 3 },
  { id: 'meals_100', field: 'meals', goal: 100, tier: 1 }, { id: 'meals_500', field: 'meals', goal: 500, tier: 2 }, { id: 'meals_2500', field: 'meals', goal: 2500, tier: 3 },
  { id: 'co2_100', field: 'co2eKg', goal: 100, tier: 2 },
];
const FACE = { 1: ['#E3F1E7', '#12703F'], 2: ['#FBE0A8', '#8A4B00'], 3: ['#F5A623', '#14211A'] };
const SYMBOL = {
  rescues: 'M34 52h28a14 14 0 0 1-28 0zM48 26v10M38 30v7M58 30v7',
  meals: 'M34 48a14 14 0 1 0 28 0a14 14 0 1 0-28 0M26 34v30M70 34v30',
  co2eKg: 'M36 60c0-20 10-28 26-28c0 18-8 28-26 28zM36 64c3-10 8-16 15-21',
};
// Scalloped like a pressed foil plate
const EDGE = `${Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * Math.PI * 2; const r = i % 2 ? 41 : 45; return `${i ? 'L' : 'M'}${(48 + r * Math.cos(a)).toFixed(1)} ${(48 + r * Math.sin(a)).toFixed(1)}`; }).join('')}Z`;

export function Medal({ id, className }) {
  const badge = BADGES.find((b) => b.id === id);
  if (!badge) return null;
  const [bg, ink] = FACE[badge.tier];
  return (
    <svg viewBox="0 0 96 96" className={cn('size-20', className)} aria-hidden="true">
      <path fill={bg} stroke={ink} strokeWidth="2" d={EDGE} />
      <circle cx="48" cy="48" r="33" fill="none" stroke={ink} strokeWidth="1.5" opacity=".45" />
      <path d={SYMBOL[badge.field]} fill="none" stroke={ink} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
