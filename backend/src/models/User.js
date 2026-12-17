import mongoose from 'mongoose';
import { demo, geoPoint, ref } from './shared.js';

export const ROLES = ['donor', 'ngo', 'volunteer', 'admin'];
export const DONOR_TYPES = ['individual', 'restaurant', 'hotel', 'hostel', 'caterer', 'event_organiser'];
export const VEHICLES = ['walk', 'bicycle', 'motorbike', 'car', 'van'];

const schema = new mongoose.Schema({
  demo,
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  phone: String,
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ROLES, required: true },
  donorType: { type: String, enum: DONOR_TYPES },
  language: { type: String, enum: ['en', 'hi'], default: 'en' },
  emailVerified: { type: Boolean, default: false },
  tokenVersion: { type: Number, default: 0 },
  isActive: { type: Boolean, default: true },
  address: String,
  city: String,
  location: geoPoint,
  trustScore: { type: Number, default: 70, min: 0, max: 100 },
  verificationStatus: { type: String, enum: ['none', 'pending', 'approved', 'rejected', 'suspended'], default: 'none' },
  // Embedded (not separate collections) so $geoNear matching and capacity or
  // availability claims are single atomic operations on one document.
  ngo: {
    orgName: String,
    registrationNo: String,
    dailyCapacity: { type: Number, default: 100 },
    acceptsNonVeg: { type: Boolean, default: true },
    serviceRadiusKm: { type: Number, default: 15 },
    reservedDay: String,
    reservedMeals: { type: Number, default: 0 },
  },
  volunteer: {
    vehicle: { type: String, enum: VEHICLES, default: 'motorbike' },
    isAvailable: { type: Boolean, default: false },
    activeTask: ref('DeliveryTask', { default: null }),
  },
}, { timestamps: true });

schema.index({ location: '2dsphere' });
schema.index({ role: 1, verificationStatus: 1 });

export const User = mongoose.model('User', schema);
