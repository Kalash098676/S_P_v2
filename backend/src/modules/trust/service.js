import { TrustEvent, User } from '../../models/index.js';

/** Every reason a score can change, in one place. */
export const TRUST_RULES = {
  delivery_completed: 3,
  pickup_on_time: 2,
  pickup_late: -2,
  donation_completed: 2,
  receipt_confirmed: 1,
  rating_5: 2,
  rating_4: 1,
  rating_3: 0,
  rating_2: -2,
  rating_1: -4,
  task_released: -4,
  late_cancel: -3,
  complaint_upheld: -10,
};

export async function addTrust(userId, reason, donation) {
  const delta = TRUST_RULES[reason];
  if (!userId || !delta) return;
  const user = await User.findByIdAndUpdate(
    userId,
    [{ $set: { trustScore: { $max: [0, { $min: [100, { $add: [{ $ifNull: ['$trustScore', 70] }, delta] }] }] } } }],
    { returnDocument: 'after', updatePipeline: true },
  ).select('trustScore');
  if (user) await TrustEvent.create({ user: userId, reason, delta, scoreAfter: user.trustScore, donation });
}
