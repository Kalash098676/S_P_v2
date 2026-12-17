import crypto from 'node:crypto';
import { env } from '../../config/env.js';
import { CustodyEvent, DeliveryTask } from '../../models/index.js';
import { badRequest, conflict, forbidden } from '../../utils/errors.js';
import { distanceKm, point } from '../../utils/geo.js';
import { MIN } from '../../utils/time.js';
import { linkTo, transition } from '../donations/status.js';
import { recordImpact } from '../impact/service.js';
import { closeTask } from '../matching/service.js';
import { notify } from '../notifications/service.js';
import { addTrust } from '../trust/service.js';

const MAX_TRIES = 5;
const LOCK = 10 * MIN;
const FRIDGE_RADIUS_KM = 0.3;

/**
 * Codes are derived, not stored. The random nonce belongs to one task, so a
 * reassigned volunteer can never use a code from the earlier assignment.
 */
export function custodyCode(task, step) {
  const mac = crypto.createHmac('sha256', env.JWT_SECRET).update(`custody:${task._id}:${task.nonce}:${step}`).digest();
  return String(mac.readUInt32BE(0) % 1_000_000).padStart(6, '0');
}

export const loadTask = (d) => DeliveryTask.findById(d.task).select('+nonce');

async function checkCode(task, step, code) {
  if (task.codeLockedUntil > new Date()) throw badRequest('Too many wrong codes. Please wait 10 minutes.', 'CODE_LOCKED');
  const expected = custodyCode(task, step);
  if (crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(code))) return;
  const t = await DeliveryTask.findByIdAndUpdate(task._id, { $inc: { codeAttempts: 1 } }, { returnDocument: 'after' });
  if (t.codeAttempts >= MAX_TRIES) {
    await DeliveryTask.updateOne({ _id: task._id }, { codeAttempts: 0, codeLockedUntil: new Date(Date.now() + LOCK) });
    throw badRequest('Too many wrong codes. Please wait 10 minutes.', 'CODE_LOCKED');
  }
  throw badRequest('That code is not right', 'CODE_INVALID', { attemptsLeft: MAX_TRIES - t.codeAttempts });
}

const record = (d, step, actor, { method, photo, location }) =>
  CustodyEvent.create({ donation: d._id, step, actor, method, photo, ...(location && { location: point(location.lng, location.lat) }) });

const stale = () => conflict('This step was already done. Please refresh.', 'TOO_LATE');

/** d is a populated donation; refs are read through _id. */
export async function pickup(d, user, body) {
  if (d.status !== 'volunteer_assigned') throw stale();
  const task = await loadTask(d);
  await checkCode(task, 'pickup', body.code);
  const moved = await transition(d._id, 'volunteer_assigned', 'picked_up', { by: user._id, where: { task: task._id } });
  if (!moved) throw stale();
  await DeliveryTask.updateOne({ _id: task._id }, { status: 'picked_up', pickedUpAt: new Date(), codeAttempts: 0 });
  await record(d, 'pickup', user._id, body);
  await addTrust(user._id, new Date() <= d.pickupUntil ? 'pickup_on_time' : 'pickup_late', d._id);
  await notify([moved.donor, moved.ngo], 'picked_up', { title: d.title, volunteer: user.name }, linkTo(d));
  return moved;
}

export async function deliver(d, user, body) {
  if (d.status !== 'picked_up') throw stale();
  const task = await loadTask(d);
  if (d.fridge) {
    // Nobody is at a fridge to show a code, so being there is the proof.
    if (!body.location) throw badRequest('Turn on location to confirm you are at the fridge', 'LOCATION_REQUIRED');
    const km = distanceKm(d.fridge.location.coordinates, [body.location.lng, body.location.lat]);
    if (km > FRIDGE_RADIUS_KM) throw badRequest('You need to be at the fridge to confirm this', 'TOO_FAR');
  } else {
    if (!body.code) throw badRequest('Enter the code the NGO shows you', 'VALIDATION_ERROR', { fields: { code: 'Enter the 6-digit code' } });
    await checkCode(task, 'delivery', body.code);
  }
  const moved = await transition(d._id, 'picked_up', 'delivered', { by: user._id, where: { task: task._id } });
  if (!moved) throw stale();
  await record(d, 'delivery', user._id, { ...body, method: d.fridge ? 'geo' : body.method });
  await closeTask(task._id, 'delivered');
  await addTrust(user._id, 'delivery_completed', d._id);
  await notify([moved.donor, moved.ngo], 'delivered', { title: d.title }, linkTo(d));
  return d.fridge ? finish(moved, user, { method: 'geo' }) : moved;
}

async function finish(d, user, body) {
  const done = await transition(d._id, 'delivered', 'completed', { by: user._id });
  if (!done) throw stale();
  await record(done, 'completion', user._id, body);
  const impact = await recordImpact(done);
  await addTrust(done.donor, 'donation_completed', done._id);
  if (done.ngo) await addTrust(done.ngo, 'receipt_confirmed', done._id);
  await notify([done.donor, done.volunteer], 'completed', { title: done.title, meals: impact.meals, co2: impact.co2eKg }, linkTo(done));
  return done;
}

export async function complete(d, user, body) {
  if (d.status !== 'delivered') throw stale();
  if (String(d.ngo?._id) !== String(user._id)) throw forbidden();
  return finish(d, user, { ...body, method: 'confirm' });
}
