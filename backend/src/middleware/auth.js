import { COOKIE, userFromToken } from '../modules/auth/session.js';
import { forbidden, unauthorized } from '../utils/errors.js';

export async function authenticate(req, _res, next) {
  const bearer = req.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
  req.user = await userFromToken(bearer ?? req.cookies?.[COOKIE]);
  next(req.user ? undefined : unauthorized());
}

export const requireRole = (...roles) => (req, _res, next) =>
  next(roles.includes(req.user.role) ? undefined : forbidden());

/** Many visitors share the demo accounts, so nobody may rename them or lock others out. */
export const notDemo = (req, _res, next) =>
  next(req.user.demo ? forbidden('Demo accounts are shared, so this cannot be changed', 'DEMO_ACCOUNT') : undefined);

/** NGOs and volunteers must pass document checks before handling food. */
export const requireApproved = (req, _res, next) =>
  next(['ngo', 'volunteer'].includes(req.user.role) && req.user.verificationStatus !== 'approved'
    ? forbidden('Your account needs to be verified first', 'NOT_VERIFIED')
    : undefined);
