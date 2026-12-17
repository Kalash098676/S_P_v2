import mongoose from 'mongoose';

const { Schema } = mongoose;
export const ref = (model, extra = {}) => ({ type: Schema.Types.ObjectId, ref: model, ...extra });
/** True only for showcase data. See scripts/seedShowcase.js. */
export const demo = { type: Boolean, default: false, index: true };
export const geoPoint = new Schema(
  { type: { type: String, enum: ['Point'], default: 'Point' }, coordinates: { type: [Number], required: true } },
  { _id: false },
);
