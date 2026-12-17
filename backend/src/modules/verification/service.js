import { Offer, User, Verification } from '../../models/index.js';
import { ApiError, conflict, notFound } from '../../utils/errors.js';
import { DAY } from '../../utils/time.js';
import { nextFor, unassign } from '../matching/service.js';
import { notify, notifyAdmins } from '../notifications/service.js';

export const MAX_REJECTIONS = 3;
export const RESUBMIT_AFTER = DAY;

/** The only admin actions that make sense in each state. */
export const ACTIONS = {
  pending: ['approve', 'reject'],
  approved: ['suspend'],
  rejected: ['approve'],
  suspended: ['reinstate'],
};
const RESULT = { approve: 'approved', reject: 'rejected', suspend: 'suspended', reinstate: 'approved' };

export function submitState(v, now = new Date()) {
  if (!v) return { canSubmit: true, why: null };
  if (v.status !== 'rejected') return { canSubmit: false, why: v.status };
  if (v.rejectionCount >= MAX_REJECTIONS) return { canSubmit: false, why: 'limit' };
  if (v.canResubmitAt > now) return { canSubmit: false, why: 'wait' };
  return { canSubmit: true, why: null };
}

const REFUSALS = {
  pending: ['VERIFICATION_PENDING', 'Your documents are already being reviewed'],
  approved: ['VERIFICATION_DONE', 'Your account is already verified'],
  suspended: ['VERIFICATION_SUSPENDED', 'Suspended accounts cannot submit documents. Please contact support.'],
  limit: ['VERIFICATION_LIMIT', 'Your documents were rejected 3 times. Please contact support.'],
  wait: ['VERIFICATION_WAIT', 'You can submit again 24 hours after a rejection'],
};

export async function submit(user, documents) {
  const existing = await Verification.findOne({ user: user._id });
  const { canSubmit, why } = submitState(existing);
  if (!canSubmit) throw new ApiError(409, REFUSALS[why][0], REFUSALS[why][1]);
  const v = await Verification.findOneAndUpdate(
    { user: user._id, ...(existing && { status: 'rejected', rejectionCount: existing.rejectionCount }) },
    { $set: { documents, status: 'pending', submittedAt: new Date() }, $unset: { reason: 1, canResubmitAt: 1 }, $push: { history: { status: 'pending' } } },
    { upsert: !existing, returnDocument: 'after' },
  );
  if (!v) throw conflict('This just changed. Please refresh.', 'TOO_LATE');
  await User.updateOne({ _id: user._id }, { verificationStatus: 'pending' });
  await notifyAdmins('admin_verification', { name: user.ngo?.orgName ?? user.name }, '/app/admin/verifications');
  return v;
}

export async function decide(id, action, { admin, reason }) {
  const v = await Verification.findById(id);
  if (!v) throw notFound('Verification');
  if (!ACTIONS[v.status].includes(action)) throw conflict(`You cannot ${action} an account that is ${v.status}`, 'BAD_TRANSITION');
  const status = RESULT[action];
  const before = { status: v.status, rejectionCount: v.rejectionCount };
  const next = await Verification.findOneAndUpdate(
    { _id: id, status: v.status },
    {
      $set: { status, ...(reason && { reason }), ...(action === 'reject' && { canResubmitAt: new Date(Date.now() + RESUBMIT_AFTER) }) },
      ...(!reason && { $unset: { reason: 1 } }),
      ...(action === 'reject' && { $inc: { rejectionCount: 1 } }),
      $push: { history: { status, reason, by: admin._id } },
    },
    { returnDocument: 'after' },
  );
  if (!next) throw conflict('Another admin just changed this. Please refresh.', 'TOO_LATE');
  await User.updateOne({ _id: v.user }, { verificationStatus: status, ...(action === 'suspend' && { 'volunteer.isAvailable': false }) });
  if (action === 'suspend') await withdrawFromWork(v.user, admin._id);
  await notify(v.user, `verification_${status}`, { reason: reason ?? '' }, '/app/verification');
  return { verification: next, before };
}

/** Stops someone's open offers and hands on a pickup that has not started. */
export async function withdrawFromWork(userId, by) {
  const offers = await Offer.find({ recipient: userId, status: 'pending' });
  for (const offer of offers) {
    await Offer.updateOne({ _id: offer._id, status: 'pending' }, { status: 'withdrawn' });
    await nextFor(offer);
  }
  const user = await User.findById(userId).populate('volunteer.activeTask');
  const task = user?.volunteer?.activeTask;
  // Food already collected still has to arrive, so that task continues.
  if (task?.status === 'assigned') await unassign(task.donation, { by, reason: 'admin_reassigned' });
}
