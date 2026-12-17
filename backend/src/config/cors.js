import cors from 'cors';
import { env } from './env.js';
import { ApiError } from '../utils/errors.js';

const clean = (s) => s.trim().replace(/\/+$/, '').toLowerCase();
const esc = (s) => s.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Preview URLs look like <project>-<hash or git-branch>-<scope>.vercel.app.
 * Both parts are required: matching on the project alone would let anyone
 * create "<project>-evil.vercel.app" and make credentialed requests.
 */
export function buildOriginCheck({ CLIENT_URL, VERCEL_PROJECT, VERCEL_SCOPE }) {
  const allowed = new Set(CLIENT_URL.split(',').map(clean).filter(Boolean));
  const preview = VERCEL_PROJECT && VERCEL_SCOPE
    ? new RegExp(`^https://${esc(VERCEL_PROJECT)}-[a-z0-9-]+-${esc(VERCEL_SCOPE)}\\.vercel\\.app$`)
    : null;
  return (origin) => {
    if (!origin) return true; // same-origin, curl, health checks
    const o = clean(origin);
    return allowed.has(o) || Boolean(preview?.test(o));
  };
}

export const isAllowedOrigin = buildOriginCheck(env);

const origin = (o, cb) =>
  isAllowedOrigin(o) ? cb(null, true) : cb(new ApiError(403, 'CORS_BLOCKED', 'This origin is not allowed to use the SharePlate API'));

export const corsOptions = { origin, credentials: true, maxAge: 600 };
export const corsMiddleware = cors(corsOptions);
