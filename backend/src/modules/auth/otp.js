import crypto from 'node:crypto';
import { env } from '../../config/env.js';
import { OtpToken } from '../../models/index.js';
import { otpEmail, sendEmail } from '../../services/email.js';
import { ApiError, badRequest } from '../../utils/errors.js';
import { MIN } from '../../utils/time.js';

export const OTP_TTL = 10 * MIN;
export const OTP_COOLDOWN = MIN;
export const OTP_MAX_ATTEMPTS = 5;

const hash = (purpose, email, code) => crypto.createHmac('sha256', env.JWT_SECRET).update(`${purpose}:${email}:${code}`).digest('hex');

/** Tests read codes here, because only the hash is stored. */
export const testOutbox = new Map();

export async function issueOtp({ email, purpose, language }) {
  const now = Date.now();
  const existing = await OtpToken.findOne({ email, purpose }).lean();
  const wait = existing ? existing.lastSentAt.getTime() + OTP_COOLDOWN - now : 0;
  if (wait > 0) {
    const seconds = Math.ceil(wait / 1000);
    throw new ApiError(429, 'OTP_COOLDOWN', `Please wait ${seconds} seconds before asking for another code`, { retryAfter: seconds });
  }
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  await OtpToken.findOneAndUpdate(
    { email, purpose },
    { codeHash: hash(purpose, email, code), attempts: 0, lastSentAt: new Date(now), expiresAt: new Date(now + OTP_TTL) },
    { upsert: true },
  );
  if (env.isTest) testOutbox.set(`${purpose}:${email}`, code);
  return sendEmail(otpEmail({ to: email, code, purpose, language }));
}

export async function consumeOtp({ email, purpose, code }) {
  // Counting the attempt in the same operation stops parallel guessing.
  const token = await OtpToken.findOneAndUpdate(
    { email, purpose, expiresAt: { $gt: new Date() }, attempts: { $lt: OTP_MAX_ATTEMPTS } },
    { $inc: { attempts: 1 } },
    { returnDocument: 'after' },
  );
  if (!token) throw badRequest('This code has expired or was tried too many times. Please ask for a new one.', 'OTP_EXPIRED');
  if (!crypto.timingSafeEqual(Buffer.from(token.codeHash), Buffer.from(hash(purpose, email, code)))) {
    const left = OTP_MAX_ATTEMPTS - token.attempts;
    throw badRequest(left ? `That code is not right. ${left} ${left === 1 ? 'try' : 'tries'} left.` : 'That code is not right. Please ask for a new one.', 'OTP_INVALID', { attemptsLeft: left });
  }
  const { deletedCount } = await OtpToken.deleteOne({ _id: token._id, codeHash: token.codeHash });
  if (!deletedCount) throw badRequest('This code has already been used', 'OTP_EXPIRED');
}
