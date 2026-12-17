import mongoose from 'mongoose';
import { demo, geoPoint, ref } from './shared.js';

export const STATUSES = ['posted', 'matched', 'accepted', 'volunteer_assigned', 'picked_up', 'delivered', 'completed', 'expired', 'cancelled'];
export const BEFORE_PICKUP = ['posted', 'matched', 'accepted', 'volunteer_assigned'];
export const ACTIVE = [...BEFORE_PICKUP, 'picked_up', 'delivered'];
export const FOOD_TYPES = ['veg', 'nonveg', 'egg'];
export const ALLERGENS = ['gluten', 'dairy', 'nuts', 'egg', 'soy', 'fish', 'shellfish', 'sesame', 'mustard'];

const schema = new mongoose.Schema({
  demo,
  donor: ref('User', { required: true, index: true }),
  title: { type: String, required: true, trim: true },
  items: [{ _id: false, name: String, quantity: String }],
  photos: [String],
  quantityKg: { type: Number, required: true },
  servings: { type: Number, required: true },
  foodType: { type: String, enum: FOOD_TYPES, required: true },
  allergens: [String],
  notes: String,
  pickupFrom: { type: Date, required: true },
  pickupUntil: { type: Date, required: true },
  safeUntil: { type: Date, required: true },
  expiresAt: { type: Date, required: true }, // earlier of pickupUntil and safeUntil
  address: { type: String, required: true },
  city: String,
  location: { type: geoPoint, required: true },
  allowFridge: { type: Boolean, default: true },
  // The top-level fields are the donor's final values. The AI's original
  // suggestion is kept untouched here so the two can be compared.
  aiEstimate: mongoose.Schema.Types.Mixed,
  source: { type: String, enum: ['manual', 'photo', 'voice', 'event'], default: 'manual' },
  status: { type: String, enum: STATUSES, default: 'posted' },
  statusHistory: [{ _id: false, status: String, at: { type: Date, default: Date.now }, by: ref('User'), note: String }],
  ngo: ref('User', { index: true }),
  volunteer: ref('User', { index: true }),
  fridge: ref('Fridge'),
  task: ref('DeliveryTask'),
  event: ref('Event'),
  noMatchNotified: { type: Boolean, default: false },
  urgentNotified: { type: Boolean, default: false },
  cancelReason: String,
}, { timestamps: true });

schema.index({ location: '2dsphere' });
schema.index({ status: 1, expiresAt: 1 });

export const Donation = mongoose.model('Donation', schema);
