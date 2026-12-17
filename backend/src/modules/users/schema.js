import { z } from 'zod';
import { VEHICLES } from '../../models/User.js';

// India's bounding box: catches swapped latitude/longitude and bad geocodes.
export const locationSchema = z.object({
  lng: z.number().min(68, 'Location must be in India').max(98, 'Location must be in India'),
  lat: z.number().min(6, 'Location must be in India').max(38, 'Location must be in India'),
});
export const phoneSchema = z.string().trim().transform((v) => v.replace(/[\s-]/g, '')).pipe(z.string().regex(/^(\+91|0)?[6-9]\d{9}$/, 'Enter a valid Indian mobile number'));
export const text = (min, max, message) => z.string().trim().min(min, message).max(max);

export const updateMe = z.object({
  name: text(2, 80, 'Enter your name').optional(),
  phone: phoneSchema.optional(),
  language: z.enum(['en', 'hi']).optional(),
  address: text(3, 200, 'Enter an address').optional(),
  city: text(2, 60, 'Enter a city').optional(),
  location: locationSchema.optional(),
});
export const ngoProfile = z.object({
  orgName: text(2, 120, 'Enter the organisation name').optional(),
  registrationNo: text(3, 60, 'Enter the registration number').optional(),
  dailyCapacity: z.number().int().min(1, 'At least 1 meal').max(10_000).optional(),
  acceptsNonVeg: z.boolean().optional(),
  serviceRadiusKm: z.number().min(1).max(50).optional(),
});
export const availability = z.object({ isAvailable: z.boolean(), vehicle: z.enum(VEHICLES).optional() });
