/** Removes keys MongoDB could read as operators or paths, at any depth. */
export function stripOperators(value, depth = 0) {
  if (value === null || typeof value !== 'object') return value;
  if (depth > 12) return undefined;
  if (Array.isArray(value)) return value.map((v) => stripOperators(v, depth + 1));
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    if (k.startsWith('$') || k.includes('.') || k === '__proto__') continue;
    out[k] = stripOperators(v, depth + 1);
  }
  return out;
}

export const sanitize = (req, _res, next) => {
  if (req.body && typeof req.body === 'object') req.body = stripOperators(req.body);
  next();
};
