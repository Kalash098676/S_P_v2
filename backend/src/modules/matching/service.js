import crypto from 'node:crypto';
import { sameWorld } from '../../config/demo.js';
import { DeliveryTask, Donation, Fridge, Offer, User } from '../../models/index.js';
import { emitTo } from '../../realtime/io.js';
import { conflict } from '../../utils/errors.js';
import { MIN, istDay } from '../../utils/time.js';
import { getSettings } from '../admin/settings.js';
import { linkTo, transition } from '../donations/status.js';
import { notify, notifyAdmins } from '../notifications/service.js';
import { addTrust } from '../trust/service.js';
import { scoreNgo, scoreVolunteer } from './score.js';

const RETRY_AFTER = 30 * MIN;
const minutesLeft = (d) => (d.expiresAt - Date.now()) / MIN;

export const capacityLeft = (u) => u.ngo.dailyCapacity - (u.ngo.reservedDay === istDay() ? u.ngo.reservedMeals : 0);

/** Refusals are final; people who simply missed the timer may be asked again. */
async function alreadyAsked(donation, kind) {
  return Offer.find({
    donation: donation._id,
    kind,
    $or: [{ status: { $in: ['declined', 'withdrawn'] } }, { status: 'expired', updatedAt: { $gt: new Date(Date.now() - RETRY_AFTER) } }],
  }).distinct('recipient');
}

const nearby = (donation, maxKm, query) => User.aggregate([
  { $geoNear: { near: donation.location, distanceField: 'meters', maxDistance: maxKm * 1000, spherical: true, key: 'location', query: { isActive: true, emailVerified: true, verificationStatus: 'approved', ...sameWorld(donation), ...query } } },
  { $limit: 100 },
  { $project: { name: 1, trustScore: 1, ngo: 1, volunteer: 1, meters: 1 } },
]);

async function createOffer(donation, kind, best, timerMinutes) {
  try {
    const offer = await Offer.create({
      donation: donation._id, kind, recipient: best.user._id, score: best.score, breakdown: best.breakdown,
      distanceKm: Number((best.user.meters / 1000).toFixed(1)),
      expiresAt: new Date(Math.min(Date.now() + timerMinutes * MIN, donation.expiresAt.getTime())),
    });
    emitTo(best.user._id, 'offer:new', { id: String(offer._id), kind });
    await notify(best.user._id, `offer_${kind}`, { title: donation.title, servings: donation.servings, km: offer.distanceKm }, '/app/offers');
    return offer;
  } catch (err) {
    if (err.code === 11000) return null; // another worker just made the offer
    throw err;
  }
}

export async function offerToNextNgo(donationId) {
  const donation = await Donation.findOne({ _id: donationId, status: { $in: ['posted', 'matched'] }, expiresAt: { $gt: new Date() } });
  if (!donation || await Offer.exists({ donation: donationId, kind: 'ngo', status: 'pending' })) return null;
  const settings = await getSettings();
  const left = minutesLeft(donation);
  const people = await nearby(donation, settings.maxMatchRadiusKm, {
    role: 'ngo',
    _id: { $nin: await alreadyAsked(donation, 'ngo') },
    ...(donation.foodType !== 'veg' && { 'ngo.acceptsNonVeg': true }),
  });
  const ranked = people
    .filter((u) => u.meters / 1000 <= u.ngo.serviceRadiusKm)
    .map((user) => {
      const s = scoreNgo({
        distanceKm: user.meters / 1000, minutesLeft: left, capacityLeft: capacityLeft(user), servings: donation.servings,
        trustScore: user.trustScore, maxKm: settings.maxMatchRadiusKm, weights: settings.weights,
      });
      return s && { user, ...s };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score);

  if (!ranked.length) return noNgo(donation, settings);
  // Urgent food gets a shorter timer so more NGOs can be asked in time.
  const timer = left < settings.urgentMinutes ? Math.max(3, settings.ngoOfferMinutes / 2) : settings.ngoOfferMinutes;
  const offer = await createOffer(donation, 'ngo', ranked[0], timer);
  if (offer && donation.status === 'posted') {
    const moved = await transition(donationId, 'posted', 'matched');
    if (moved) await notify(donation.donor, 'donation_matched', { title: donation.title }, linkTo(donation));
  }
  return offer;
}

async function noNgo(donation, settings) {
  if (donation.allowFridge) {
    const [fridge] = await Fridge.aggregate([
      { $geoNear: { near: donation.location, distanceField: 'meters', maxDistance: settings.maxMatchRadiusKm * 1000, spherical: true, query: { isActive: true, status: { $ne: 'out_of_service' }, ...sameWorld(donation) } } },
      { $limit: 1 },
    ]);
    if (fridge) {
      const d = await transition(donation._id, ['posted', 'matched'], 'accepted', { set: { fridge: fridge._id }, note: 'fridge_fallback' });
      if (d) {
        await notify(d.donor, 'fridge_fallback', { title: d.title, fridge: fridge.name }, linkTo(d));
        await offerToNextVolunteer(d._id);
      }
      return null;
    }
  }
  await transition(donation._id, 'matched', 'posted', { note: 'no_ngo_available' });
  const first = await Donation.updateOne({ _id: donation._id, noMatchNotified: false }, { noMatchNotified: true });
  if (first.modifiedCount) {
    await notify(donation.donor, 'no_ngo_yet', { title: donation.title }, linkTo(donation));
    await notifyAdmins('admin_no_ngo', { title: donation.title, city: donation.city ?? '' }, linkTo(donation));
  }
  return null;
}

export async function offerToNextVolunteer(donationId) {
  const donation = await Donation.findOne({ _id: donationId, status: 'accepted', expiresAt: { $gt: new Date() } });
  if (!donation || await Offer.exists({ donation: donationId, kind: 'volunteer', status: 'pending' })) return null;
  const settings = await getSettings();
  const busy = await Offer.find({ kind: 'volunteer', status: 'pending' }).distinct('recipient');
  const people = await nearby(donation, settings.maxMatchRadiusKm, {
    role: 'volunteer',
    'volunteer.isAvailable': true,
    'volunteer.activeTask': null,
    _id: { $nin: [...busy, ...await alreadyAsked(donation, 'volunteer')] },
  });
  const best = people
    .map((user) => {
      const s = scoreVolunteer({ distanceKm: user.meters / 1000, vehicle: user.volunteer.vehicle, quantityKg: donation.quantityKg, trustScore: user.trustScore, maxKm: settings.maxMatchRadiusKm });
      return s && { user, ...s };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score)[0];
  return best ? createOffer(donation, 'volunteer', best, settings.volunteerOfferMinutes) : null;
}

/** Books the meals only if today's remaining capacity still covers them. */
async function reserveCapacity(ngoId, servings) {
  const day = istDay();
  const used = { $cond: [{ $eq: ['$ngo.reservedDay', day] }, '$ngo.reservedMeals', 0] };
  const r = await User.updateOne(
    { _id: ngoId, $expr: { $gte: [{ $subtract: ['$ngo.dailyCapacity', used] }, servings] } },
    [{ $set: { 'ngo.reservedMeals': { $add: [used, servings] }, 'ngo.reservedDay': day } }],
    { updatePipeline: true },
  );
  return r.modifiedCount === 1;
}
export const releaseCapacity = (ngoId, servings) =>
  ngoId && User.updateOne({ _id: ngoId, 'ngo.reservedDay': istDay(), 'ngo.reservedMeals': { $gte: servings } }, { $inc: { 'ngo.reservedMeals': -servings } });

const gone = () => conflict('This offer is no longer available', 'OFFER_GONE');

export async function acceptOffer(offerId, user) {
  const offer = await Offer.findOneAndUpdate(
    { _id: offerId, recipient: user._id, status: 'pending', expiresAt: { $gt: new Date() } },
    { status: 'accepted' },
    { returnDocument: 'after' },
  );
  if (!offer) throw gone();
  return offer.kind === 'ngo' ? acceptAsNgo(offer, user) : acceptAsVolunteer(offer, user);
}

async function acceptAsNgo(offer, ngo) {
  const { servings } = await Donation.findById(offer.donation).select('servings');
  if (!(await reserveCapacity(ngo._id, servings))) {
    await Offer.updateOne({ _id: offer._id }, { status: 'declined' });
    await offerToNextNgo(offer.donation);
    throw conflict('This would go over your capacity for today', 'CAPACITY_FULL');
  }
  const d = await transition(offer.donation, ['matched', 'posted'], 'accepted', { set: { ngo: ngo._id }, by: ngo._id, where: { expiresAt: { $gt: new Date() } } });
  if (!d) {
    await releaseCapacity(ngo._id, servings);
    await Offer.updateOne({ _id: offer._id }, { status: 'withdrawn' });
    throw gone();
  }
  await notify(d.donor, 'donation_accepted', { title: d.title, ngo: ngo.ngo.orgName ?? ngo.name }, linkTo(d));
  await offerToNextVolunteer(d._id);
  return d;
}

/** Claims the volunteer, then the donation; undoes the claim if it was taken. */
export async function assignVolunteer(donationId, volunteer, by) {
  const d0 = await Donation.findById(donationId);
  const task = new DeliveryTask({ donation: donationId, volunteer: volunteer._id, ngo: d0?.ngo, fridge: d0?.fridge, nonce: crypto.randomBytes(16).toString('hex') });
  const claimed = await User.updateOne({ _id: volunteer._id, role: 'volunteer', verificationStatus: 'approved', 'volunteer.activeTask': null }, { 'volunteer.activeTask': task._id });
  if (!claimed.modifiedCount) throw conflict('This volunteer already has an active pickup', 'ALREADY_BUSY');
  await task.save();
  const d = await transition(donationId, 'accepted', 'volunteer_assigned', { set: { volunteer: volunteer._id, task: task._id }, by, where: { expiresAt: { $gt: new Date() } } });
  if (!d) {
    await User.updateOne({ _id: volunteer._id, 'volunteer.activeTask': task._id }, { 'volunteer.activeTask': null });
    await DeliveryTask.deleteOne({ _id: task._id });
    throw gone();
  }
  await Offer.updateMany({ donation: donationId, kind: 'volunteer', status: 'pending' }, { status: 'withdrawn' });
  await notify([d.donor, d.ngo], 'volunteer_assigned', { title: d.title, volunteer: volunteer.name }, linkTo(d));
  return d;
}

async function acceptAsVolunteer(offer, volunteer) {
  try {
    return await assignVolunteer(offer.donation, volunteer, volunteer._id);
  } catch (err) {
    await Offer.updateOne({ _id: offer._id }, { status: 'withdrawn' });
    throw err;
  }
}

export async function declineOffer(offerId, user) {
  const offer = await Offer.findOneAndUpdate({ _id: offerId, recipient: user._id, status: 'pending' }, { status: 'declined' });
  if (!offer) throw gone();
  await nextFor(offer);
}

export const nextFor = (offer) => (offer.kind === 'ngo' ? offerToNextNgo(offer.donation) : offerToNextVolunteer(offer.donation));

/** Frees a volunteer and closes their task. Safe to call more than once. */
export async function closeTask(taskId, status) {
  const task = await DeliveryTask.findByIdAndUpdate(taskId, { status, ...(status === 'delivered' && { deliveredAt: new Date() }) }, { returnDocument: 'after' });
  if (task) await User.updateOne({ _id: task.volunteer, 'volunteer.activeTask': task._id }, { 'volunteer.activeTask': null });
  return task;
}

/** Takes an assigned pickup away from its volunteer and looks for another. */
export async function unassign(donationId, { by, reason, penalise = false, lookForNext = true }) {
  const before = await Donation.findOne({ _id: donationId, status: 'volunteer_assigned' });
  const d = before && await transition(donationId, 'volunteer_assigned', 'accepted', { unset: ['volunteer', 'task'], by, note: reason, where: { task: before.task } });
  if (!d) throw conflict('The food has already been collected, so this can no longer change', 'TOO_LATE');
  await closeTask(before.task, 'cancelled');
  await Offer.updateMany({ donation: donationId, recipient: before.volunteer }, { status: 'withdrawn' });
  if (penalise) await addTrust(before.volunteer, 'task_released', donationId);
  else await notify(before.volunteer, 'task_removed', { title: d.title }, '/app');
  await notify([d.donor, d.ngo], 'volunteer_changed', { title: d.title }, linkTo(d));
  if (lookForNext) await offerToNextVolunteer(donationId);
  return d;
}

/** Ends a donation early (cancelled or expired) and frees everyone involved. */
export async function closeDonation(donation, to, { by, note, set } = {}) {
  const d = await transition(donation._id, ['posted', 'matched', 'accepted', 'volunteer_assigned'], to, { by, note, set });
  if (!d) return null;
  const offers = await Offer.find({ donation: d._id, status: 'pending' }).distinct('recipient');
  await Offer.updateMany({ donation: d._id, status: 'pending' }, { status: 'withdrawn' });
  emitTo(offers, 'offer:expired', { donation: String(d._id) });
  if (d.task) await closeTask(d.task, 'cancelled');
  if (d.ngo) await releaseCapacity(d.ngo, d.servings);
  await notify([d.donor, d.ngo, d.volunteer].filter((u) => u && String(u) !== String(by)), `donation_${to}`, { title: d.title }, linkTo(d));
  return d;
}
