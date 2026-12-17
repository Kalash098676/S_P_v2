import mongoose from 'mongoose';

const { Schema } = mongoose;
export const ref = (model, extra = {}) => ({ type: Schema.Types.ObjectId, ref: model, ...extra });
export const geoPoint = new Schema(
  { type: { type: String, enum: ['Point'], default: 'Point' }, coordinates: { type: [Number], required: true } },
  { _id: false },
);
