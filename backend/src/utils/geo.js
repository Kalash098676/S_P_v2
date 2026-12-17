const R = 6371;
const rad = (d) => (d * Math.PI) / 180;

/** Great-circle distance in km between two [lng, lat] pairs. */
export function distanceKm([lng1, lat1], [lng2, lat2]) {
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2
    + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/** Snaps to a ~500 m grid (0.005 degrees of latitude is about 555 m). */
export const roundCoords = ([lng, lat]) => [lng, lat].map((v) => Number((Math.round(v / 0.005) * 0.005).toFixed(3)));

export const point = (lng, lat) => ({ type: 'Point', coordinates: [lng, lat] });
