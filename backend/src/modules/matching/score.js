const clamp = (n) => Math.max(0, Math.min(1, n));
const SPEED_KMH = 20;
const HANDOVER_MIN = 15;

/** Rough city travel time including the handover, in minutes. */
export const etaMinutes = (km) => (km / SPEED_KMH) * 60 + HANDOVER_MIN;

/**
 * Scores an NGO from 0 to 100, or returns null when it cannot take the food
 * (too far, not enough capacity left, or no time to get there).
 */
export function scoreNgo({ distanceKm, minutesLeft, capacityLeft, servings, trustScore, maxKm, weights }) {
  const eta = etaMinutes(distanceKm);
  if (distanceKm > maxKm || capacityLeft < servings || eta >= minutesLeft) return null;
  const parts = {
    distance: clamp(1 - distanceKm / maxKm),
    time: clamp((minutesLeft - eta) / minutesLeft),
    capacity: clamp(capacityLeft / (servings * 2)),
    trust: clamp(trustScore / 100),
  };
  const total = Object.values(weights).reduce((a, b) => a + b, 0) || 1;
  const score = Object.keys(parts).reduce((sum, k) => sum + parts[k] * (weights[k] ?? 0), 0) / total;
  return {
    score: Math.round(score * 100),
    breakdown: Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, Math.round(v * 100)])),
  };
}

const REACH_KM = { walk: 2, bicycle: 6 };
const CARRY_KG = { walk: 8, bicycle: 12, motorbike: 30 };

export function scoreVolunteer({ distanceKm, vehicle, quantityKg, trustScore, maxKm }) {
  if (distanceKm > Math.min(maxKm, REACH_KM[vehicle] ?? Infinity)) return null;
  if (quantityKg > (CARRY_KG[vehicle] ?? Infinity)) return null;
  const parts = { distance: clamp(1 - distanceKm / maxKm), trust: clamp(trustScore / 100) };
  return {
    score: Math.round((parts.distance * 0.7 + parts.trust * 0.3) * 100),
    breakdown: { distance: Math.round(parts.distance * 100), trust: Math.round(parts.trust * 100) },
  };
}
