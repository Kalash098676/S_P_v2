import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User } from '../../models/index.js';
import { DONOR_TYPES } from '../../models/User.js';
import { authenticate, notDemo } from '../../middleware/auth.js';
import { authLimiter } from '../../middleware/rateLimit.js';
import { validate } from '../../middleware/validate.js';
import { badRequest, conflict, forbidden, notFound, unauthorized } from '../../utils/errors.js';
import { disconnectUser } from '../../realtime/io.js';
import { applyLocation, toMe } from '../users/service.js';
import { locationSchema, phoneSchema, text } from '../users/schema.js';
import { consumeOtp, issueOtp } from './otp.js';
import { endSession, startSession } from './session.js';

const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email'));
// bcrypt ignores everything after 72 bytes, so longer input is refused.
const password = z.string().min(8, 'Use at least 8 characters')
  .refine((v) => Buffer.byteLength(v) <= 72, 'Use a shorter password')
  .refine((v) => /\p{L}/u.test(v) && /\d/.test(v), 'Use at least one letter and one number');
const code = z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code');
const language = z.enum(['en', 'hi']).default('en');

const registerSchema = z.object({
  name: text(2, 80, 'Enter your name'),
  email,
  password,
  phone: phoneSchema.optional(),
  role: z.enum(['donor', 'ngo', 'volunteer'], 'Choose how you want to join'),
  donorType: z.enum(DONOR_TYPES).optional(),
  orgName: text(2, 120, 'Enter the organisation name').optional(),
  city: text(2, 60, 'Enter your city').optional(),
  address: text(3, 200, 'Enter an address').optional(),
  location: locationSchema.optional(),
  language,
}).superRefine((v, ctx) => {
  if (v.role === 'donor' && !v.donorType) ctx.addIssue({ code: 'custom', path: ['donorType'], message: 'Choose a donor type' });
  if (v.role === 'ngo' && !v.orgName) ctx.addIssue({ code: 'custom', path: ['orgName'], message: 'Enter the organisation name' });
});

export const hashPassword = (p) => bcrypt.hash(p, 11);
// Compared against when the email is unknown, so timing does not reveal it.
const DUMMY = bcrypt.hashSync('not-a-real-password-1', 11);

export const authRouter = Router();

authRouter.post('/register', authLimiter, validate({ body: registerSchema }), async (req, res) => {
  const { password: plain, location, orgName, donorType, ...rest } = req.valid.body;
  if (await User.exists({ email: rest.email })) {
    throw conflict('An account with this email already exists. Log in, or reset your password.', 'EMAIL_TAKEN');
  }
  const user = new User({ ...rest, passwordHash: await hashPassword(plain) });
  if (rest.role === 'donor') user.donorType = donorType;
  if (rest.role === 'ngo') user.ngo.orgName = orgName;
  applyLocation(user, location);
  await user.save();
  const emailSent = await issueOtp({ email: user.email, purpose: 'verify_email', language: user.language });
  res.status(201).json({ email: user.email, emailSent });
});

authRouter.post('/verify-otp', authLimiter, validate({ body: z.object({ email, code }) }), async (req, res) => {
  const { email: mail, code: value } = req.valid.body;
  await consumeOtp({ email: mail, purpose: 'verify_email', code: value });
  const user = await User.findOneAndUpdate({ email: mail, isActive: true }, { emailVerified: true }, { returnDocument: 'after' });
  if (!user) throw badRequest('This code has expired. Please ask for a new one.', 'OTP_EXPIRED');
  res.json({ user: toMe(user), token: startSession(res, user) });
});

authRouter.post('/resend-otp', authLimiter, validate({ body: z.object({ email }) }), async (req, res) => {
  const user = await User.findOne({ email: req.valid.body.email, emailVerified: false });
  const emailSent = user ? await issueOtp({ email: user.email, purpose: 'verify_email', language: user.language }) : true;
  res.json({ emailSent });
});

authRouter.post('/login', authLimiter, validate({ body: z.object({ email, password: z.string().min(1, 'Enter your password').max(200) }) }), async (req, res) => {
  const user = await User.findOne({ email: req.valid.body.email }).select('+passwordHash');
  const ok = await bcrypt.compare(req.valid.body.password, user?.passwordHash ?? DUMMY);
  if (!user || !ok) throw unauthorized('Email or password is not right', 'BAD_CREDENTIALS');
  if (!user.isActive) throw forbidden('This account has been deactivated. Please contact support.', 'ACCOUNT_DISABLED');
  if (!user.emailVerified) throw forbidden('Please verify your email first', 'EMAIL_NOT_VERIFIED');
  res.json({ user: toMe(user), token: startSession(res, user) });
});

/** The shared showcase accounts that anyone may open. Never an admin, and never a real person's account. */
const DEMO_ROLES = ['donor', 'ngo', 'volunteer'];
const demoUser = (role) => ({ demo: true, role, email: `${role}@demo.shareplate.invalid`, isActive: true });

authRouter.get('/demo', async (_req, res) => {
  const found = await User.find({ $or: DEMO_ROLES.map(demoUser) }).distinct('role');
  res.json({ roles: DEMO_ROLES.filter((r) => found.includes(r)) });
});

authRouter.post('/demo', authLimiter, validate({ body: z.object({ role: z.enum(DEMO_ROLES) }) }), async (req, res) => {
  const user = await User.findOne(demoUser(req.valid.body.role));
  if (!user) throw notFound('Demo account');
  res.json({ user: toMe(user), token: startSession(res, user) });
});

authRouter.post('/logout', validate({ body: z.object({ everywhere: z.boolean().default(false) }) }), async (req, res, next) => {
  endSession(res);
  if (!req.valid.body.everywhere) return res.json({ ok: true });
  return authenticate(req, res, async (err) => {
    if (err) return next(err);
    await User.updateOne({ _id: req.user._id }, { $inc: { tokenVersion: 1 } });
    disconnectUser(req.user._id);
    return res.json({ ok: true });
  });
});

authRouter.post('/forgot-password', authLimiter, validate({ body: z.object({ email }) }), async (req, res) => {
  const user = await User.findOne({ email: req.valid.body.email, isActive: true });
  // Same answer either way, so this cannot be used to look up accounts.
  if (user) await issueOtp({ email: user.email, purpose: 'reset_password', language: user.language }).catch((err) => { if (err.code !== 'OTP_COOLDOWN') throw err; });
  res.json({ ok: true });
});

authRouter.post('/reset-password', authLimiter, validate({ body: z.object({ email, code, password }) }), async (req, res) => {
  const { email: mail, code: value, password: plain } = req.valid.body;
  await consumeOtp({ email: mail, purpose: 'reset_password', code: value });
  // Receiving the code also proves the email address belongs to them.
  const user = await User.findOneAndUpdate({ email: mail }, { passwordHash: await hashPassword(plain), emailVerified: true, $inc: { tokenVersion: 1 } });
  if (user) disconnectUser(user._id);
  endSession(res);
  res.json({ ok: true });
});

authRouter.post('/change-password', authLimiter, authenticate, notDemo, validate({ body: z.object({ currentPassword: z.string().min(1, 'Enter your current password').max(200), password }) }), async (req, res) => {
  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!(await bcrypt.compare(req.valid.body.currentPassword, user.passwordHash))) {
    throw badRequest('Your current password is not right', 'BAD_CREDENTIALS', { fields: { currentPassword: 'Your current password is not right' } });
  }
  user.passwordHash = await hashPassword(req.valid.body.password);
  user.tokenVersion += 1;
  await user.save();
  res.json({ user: toMe(user), token: startSession(res, user) });
});

authRouter.get('/me', authenticate, (req, res) => res.json({ user: toMe(req.user) }));
