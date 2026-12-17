import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';

const make = (minutes, limit, message) => rateLimit({
  windowMs: minutes * 60_000,
  limit,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => env.isTest,
  handler: (_req, res) => res.status(429).json({ error: { code: 'RATE_LIMITED', message } }),
});

export const globalLimiter = make(1, 240, 'Too many requests. Please slow down and try again in a minute.');
export const authLimiter = make(15, 40, 'Too many attempts. Please try again in 15 minutes.');
export const aiLimiter = make(10, 30, 'You have used the AI helper a lot. Please try again in a few minutes.');
export const uploadLimiter = make(10, 40, 'Too many uploads. Please try again in a few minutes.');
