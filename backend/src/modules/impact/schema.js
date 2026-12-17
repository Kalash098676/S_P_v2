import { z } from 'zod';
import { PERIODS } from './board.js';

/** Period and city of a leaderboard. */
export const boardFilter = {
  period: z.enum(PERIODS).default('month'),
  city: z.string().trim().max(60).optional().transform((v) => v || undefined),
};
