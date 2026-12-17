import { z } from 'zod';
import { ALLERGENS, FOOD_TYPES } from '../../models/Donation.js';
import { isOwnImage } from '../../services/storage.js';
import { objectId } from '../../middleware/validate.js';
import { HOUR, MIN } from '../../utils/time.js';
import { locationSchema, text } from '../users/schema.js';

export const photo = z.string().max(500).refine(isOwnImage, 'Upload the photo through SharePlate');
const when = z.coerce.date('Choose a date and time');

const aiEstimate = z.object({
  items: z.array(z.object({ name: z.string().max(80), quantity: z.string().max(40).optional() })).max(20).optional(),
  title: z.string().max(120).optional(),
  servings: z.number().optional(),
  quantityKg: z.number().optional(),
  foodType: z.enum(FOOD_TYPES).optional(),
  allergens: z.array(z.string().max(20)).max(12).optional(),
  safeHours: z.number().optional(),
  confidence: z.number().optional(),
  source: z.enum(['photo', 'voice']).optional(),
}).optional();

export const createDonation = z.object({
  title: text(3, 120, 'Say what the food is'),
  items: z.array(z.object({ name: text(1, 80, 'Name the item'), quantity: z.string().trim().max(40).optional() })).max(20).default([]),
  photos: z.array(photo).max(5).default([]),
  quantityKg: z.number('Enter the weight in kg').positive('Enter the weight in kg').max(2000),
  servings: z.number('Enter how many people it can feed').int().min(1, 'Enter how many people it can feed').max(5000),
  foodType: z.enum(FOOD_TYPES, 'Choose veg, egg or non-veg'),
  allergens: z.array(z.enum(ALLERGENS)).max(ALLERGENS.length).default([]),
  notes: z.string().trim().max(500).optional(),
  pickupFrom: when,
  pickupUntil: when,
  safeUntil: when,
  address: text(5, 250, 'Enter the pickup address'),
  city: z.string().trim().max(60).optional(),
  location: locationSchema,
  allowFridge: z.boolean().default(true),
  source: z.enum(['manual', 'photo', 'voice', 'event']).default('manual'),
  aiEstimate,
  eventId: objectId.optional(),
}).superRefine((v, ctx) => {
  const issue = (path, message) => ctx.addIssue({ code: 'custom', path: [path], message });
  const now = Date.now();
  if (v.pickupUntil <= v.pickupFrom) issue('pickupUntil', 'Pickup must end after it starts');
  if (v.pickupUntil < now + 20 * MIN) issue('pickupUntil', 'Leave at least 20 minutes for pickup');
  if (v.safeUntil < now + 20 * MIN) issue('safeUntil', 'This food is too close to its safe time to rescue');
  if (v.safeUntil > now + 72 * HOUR) issue('safeUntil', 'Choose a time within 3 days');
  if (v.pickupFrom > v.safeUntil) issue('pickupFrom', 'Pickup must start before the food stops being safe');
});

export const updateDonation = z.object({
  title: text(3, 120, 'Say what the food is').optional(),
  notes: z.string().trim().max(500).optional(),
  photos: z.array(photo).max(5).optional(),
  pickupUntil: when.optional(),
  safeUntil: when.optional(),
});

export const listDonations = z.object({
  scope: z.enum(['active', 'past', 'all']).default('all'),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});
