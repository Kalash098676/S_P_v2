import mongoose from 'mongoose';
import { demo, geoPoint, ref } from './shared.js';

const { Schema, model } = mongoose;
const { Mixed } = Schema.Types;
const ts = { timestamps: true };

export { User } from './User.js';
export { Donation } from './Donation.js';

const otp = new Schema({
  email: { type: String, required: true },
  purpose: { type: String, enum: ['verify_email', 'reset_password'], required: true },
  codeHash: { type: String, required: true },
  attempts: { type: Number, default: 0 },
  lastSentAt: { type: Date, required: true },
  expiresAt: { type: Date, required: true },
});
otp.index({ email: 1, purpose: 1 }, { unique: true });
otp.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const OtpToken = model('OtpToken', otp);

export const Verification = model('Verification', new Schema({
  demo,
  user: ref('User', { required: true, unique: true }),
  documents: [{ _id: false, label: String, publicId: String, format: String, resourceType: String }],
  status: { type: String, enum: ['pending', 'approved', 'rejected', 'suspended'], default: 'pending' },
  reason: String,
  rejectionCount: { type: Number, default: 0 },
  canResubmitAt: Date,
  submittedAt: Date,
  history: [{ _id: false, status: String, reason: String, by: ref('User'), at: { type: Date, default: Date.now } }],
}, ts));

const offer = new Schema({
  demo,
  donation: ref('Donation', { required: true }),
  recipient: ref('User', { required: true }),
  kind: { type: String, enum: ['ngo', 'volunteer'], required: true },
  score: Number,
  breakdown: Mixed,
  distanceKm: Number,
  status: { type: String, enum: ['pending', 'accepted', 'declined', 'expired', 'withdrawn'], default: 'pending' },
  expiresAt: { type: Date, required: true },
}, ts);
// At most one live offer per donation and kind, even if two jobs race.
offer.index({ donation: 1, kind: 1 }, { unique: true, partialFilterExpression: { status: 'pending' } });
offer.index({ recipient: 1, status: 1 });
offer.index({ status: 1, expiresAt: 1 });
export const Offer = model('Offer', offer);

export const DeliveryTask = model('DeliveryTask', new Schema({
  demo,
  donation: ref('Donation', { required: true }),
  volunteer: ref('User', { required: true, index: true }),
  ngo: ref('User'),
  fridge: ref('Fridge'),
  status: { type: String, enum: ['assigned', 'picked_up', 'delivered', 'cancelled'], default: 'assigned' },
  nonce: { type: String, required: true, select: false },
  codeAttempts: { type: Number, default: 0 },
  codeLockedUntil: Date,
  routePoints: [{ _id: false, lng: Number, lat: Number, at: Date }],
  pickedUpAt: Date,
  deliveredAt: Date,
}, ts));

export const CustodyEvent = model('CustodyEvent', new Schema({
  demo,
  donation: ref('Donation', { required: true, index: true }),
  step: { type: String, enum: ['pickup', 'delivery', 'completion'], required: true },
  actor: ref('User', { required: true }),
  method: { type: String, enum: ['otp', 'qr', 'confirm', 'geo'] },
  photo: String,
  location: geoPoint,
  at: { type: Date, default: Date.now },
}));

const notification = new Schema({
  demo,
  user: ref('User', { required: true }),
  type: { type: String, required: true },
  params: Mixed,
  link: String,
  readAt: { type: Date, default: null },
}, ts);
notification.index({ user: 1, createdAt: -1 });
notification.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 86400 });
export const Notification = model('Notification', notification);

const impact = new Schema({
  demo,
  donation: ref('Donation', { required: true, unique: true }),
  donor: ref('User', { index: true }),
  ngo: ref('User', { index: true }),
  volunteer: ref('User', { index: true }),
  city: String,
  meals: Number,
  kg: Number,
  co2eKg: Number,
  waterL: Number,
  certificateId: { type: String, unique: true },
}, ts);
impact.index({ createdAt: -1 });
export const ImpactRecord = model('ImpactRecord', impact);

const badge = new Schema({
  demo,
  user: ref('User', { required: true }),
  badge: { type: String, required: true },
  awardedAt: { type: Date, default: Date.now },
});
badge.index({ user: 1, badge: 1 }, { unique: true });
export const UserBadge = model('UserBadge', badge);

const trust = new Schema({
  demo,
  user: ref('User', { required: true }),
  reason: { type: String, required: true },
  delta: Number,
  scoreAfter: Number,
  donation: ref('Donation'),
}, ts);
trust.index({ user: 1, createdAt: -1 });
export const TrustEvent = model('TrustEvent', trust);

const rating = new Schema({
  demo,
  donation: ref('Donation', { required: true }),
  from: ref('User', { required: true }),
  to: ref('User', { required: true, index: true }),
  stars: { type: Number, min: 1, max: 5, required: true },
  comment: String,
}, ts);
rating.index({ donation: 1, from: 1, to: 1 }, { unique: true });
export const Rating = model('Rating', rating);

const event = new Schema({
  demo,
  donor: ref('User', { required: true, index: true }),
  name: { type: String, required: true },
  type: { type: String, enum: ['wedding', 'function', 'corporate', 'festival', 'other'], required: true },
  guests: { type: Number, required: true },
  foodType: { type: String, enum: ['veg', 'nonveg', 'egg'], default: 'veg' },
  startsAt: Date,
  endsAt: { type: Date, required: true },
  address: { type: String, required: true },
  location: { type: geoPoint, required: true },
  status: { type: String, enum: ['scheduled', 'alerted', 'donated', 'cancelled'], default: 'scheduled' },
  alertSentAt: Date,
  alertedCount: Number,
  donation: ref('Donation'),
}, ts);
event.index({ status: 1, endsAt: 1 });
export const Event = model('Event', event);

const fridge = new Schema({
  demo,
  name: { type: String, required: true },
  address: String,
  location: { type: geoPoint, required: true },
  status: { type: String, enum: ['stocked', 'low', 'empty', 'out_of_service'], default: 'empty' },
  isActive: { type: Boolean, default: true },
  updates: [{ _id: false, status: String, photo: String, by: ref('User'), at: { type: Date, default: Date.now } }],
}, ts);
fridge.index({ location: '2dsphere' });
export const Fridge = model('Fridge', fridge);

export const Complaint = model('Complaint', new Schema({
  demo,
  raisedBy: ref('User', { required: true, index: true }),
  against: ref('User'),
  donation: ref('Donation'),
  category: { type: String, enum: ['food_quality', 'no_show', 'behaviour', 'wrong_info', 'other'], required: true },
  description: { type: String, required: true },
  evidence: [String],
  status: { type: String, enum: ['open', 'investigating', 'upheld', 'dismissed'], default: 'open' },
  resolution: String,
}, ts));

const chat = new Schema({
  demo,
  user: ref('User', { required: true, index: true }),
  role: { type: String, enum: ['user', 'assistant'] },
  text: String,
  source: { type: String, enum: ['ai', 'fallback'] },
}, ts);
chat.index({ createdAt: 1 }, { expireAfterSeconds: 30 * 86400 });
export const ChatMessage = model('ChatMessage', chat);

const audit = new Schema({
  admin: ref('User', { required: true }),
  action: { type: String, required: true },
  targetType: String,
  targetId: Schema.Types.ObjectId,
  before: Mixed,
  after: Mixed,
  ip: String,
}, ts);
audit.index({ createdAt: -1 });
export const AuditLog = model('AuditLog', audit);

export const SETTING_DEFAULTS = {
  ngoOfferMinutes: 10,
  volunteerOfferMinutes: 5,
  urgentMinutes: 120,
  maxMatchRadiusKm: 25,
  weights: { distance: 0.4, time: 0.2, capacity: 0.2, trust: 0.2 },
  co2ePerKg: 2.5,
  waterLPerKg: 1000,
};
export const Setting = model('Setting', new Schema({ _id: String, values: Mixed }, { ...ts, minimize: false }));
