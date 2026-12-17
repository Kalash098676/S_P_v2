import { Donation, Offer } from '../models/index.js';
import { BEFORE_PICKUP } from '../models/Donation.js';
import { emitTo } from '../realtime/io.js';
import { MIN } from '../utils/time.js';
import { getSettings } from '../modules/admin/settings.js';
import { linkTo } from '../modules/donations/status.js';
import { closeDonation, nextFor, offerToNextNgo, offerToNextVolunteer } from '../modules/matching/service.js';
import { alertEvents } from '../modules/events/alerts.js';
import { notify } from '../modules/notifications/service.js';

async function expireOffers(now) {
  for (const { _id } of await Offer.find({ status: 'pending', expiresAt: { $lte: now } }).select('_id').lean()) {
    const offer = await Offer.findOneAndUpdate({ _id, status: 'pending' }, { status: 'expired' }, { returnDocument: 'after' });
    if (!offer) continue;
    emitTo(offer.recipient, 'offer:expired', { id: String(_id) });
    await nextFor(offer);
  }
}

async function expireDonations(now) {
  for (const d of await Donation.find({ status: { $in: BEFORE_PICKUP }, expiresAt: { $lte: now } })) await closeDonation(d, 'expired');
}

async function warnUrgent(now) {
  const { urgentMinutes } = await getSettings();
  const soon = new Date(now.getTime() + urgentMinutes * MIN);
  for (const d of await Donation.find({ status: { $in: ['posted', 'matched', 'accepted'] }, urgentNotified: false, expiresAt: { $gt: now, $lte: soon } })) {
    const first = await Donation.updateOne({ _id: d._id, urgentNotified: false }, { urgentNotified: true });
    if (first.modifiedCount) await notify(d.donor, 'donation_urgent', { title: d.title, minutes: Math.round((d.expiresAt - now) / MIN) }, linkTo(d));
  }
}

/** Food closest to expiry is always matched first. */
async function retryWaiting(now) {
  const waiting = await Donation.find({ status: { $in: ['posted', 'matched', 'accepted'] }, expiresAt: { $gt: now } }).sort('expiresAt').limit(200).select('status').lean();
  for (const d of waiting) await (d.status === 'accepted' ? offerToNextVolunteer(d._id) : offerToNextNgo(d._id));
}

/**
 * All timers live in the database, so a restarted or sleeping server simply
 * catches up on its next sweep.
 */
export async function runSweep(now = new Date()) {
  for (const step of [expireDonations, expireOffers, warnUrgent, retryWaiting, alertEvents]) {
    try { await step(now); } catch (err) { console.error(`[sweep] ${step.name}`, err); }
  }
}

export function startSweeper(intervalMs = 20_000) {
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try { await runSweep(); } finally { running = false; }
  };
  tick();
  const timer = setInterval(tick, intervalMs);
  return () => clearInterval(timer);
}
