import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { User } from '../../models/index.js';
import { DAY } from '../../utils/time.js';

export const COOKIE = 'sp_token';

const cookieOptions = () => ({
  httpOnly: true,
  secure: env.isProd,
  sameSite: env.isProd ? 'none' : 'lax',
  path: '/',
});

export const signToken = (user) => jwt.sign({ sub: String(user._id), tv: user.tokenVersion }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN, algorithm: 'HS256' });

export function startSession(res, user) {
  const token = signToken(user);
  res.cookie(COOKIE, token, { ...cookieOptions(), maxAge: env.JWT_COOKIE_EXPIRES_DAYS * DAY });
  return token;
}
export const endSession = (res) => res.clearCookie(COOKIE, cookieOptions());

/** Resolves a token to a live user, or null. Shared by HTTP and sockets. */
export async function userFromToken(token) {
  if (!token) return null;
  try {
    const { sub, tv } = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
    const user = await User.findById(sub);
    return user?.isActive && user.emailVerified && user.tokenVersion === tv ? user : null;
  } catch {
    return null;
  }
}
