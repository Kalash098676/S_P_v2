import { sameWorld } from '../../config/demo.js';
import { Event, User } from '../../models/index.js';
import { HOUR } from '../../utils/time.js';
import { getSettings } from '../admin/settings.js';
import { notify } from '../notifications/service.js';

const SURPLUS_SHARE = 0.15; // typical share of event food left over

/** Two hours before an event ends, tell the host and everyone nearby. */
export async function alertEvents(now) {
  const due = await Event.find({ status: 'scheduled', endsAt: { $gt: now, $lte: new Date(now.getTime() + 2 * HOUR) } });
  const { maxMatchRadiusKm } = await getSettings();
  for (const e of due) {
    const claimed = await Event.updateOne({ _id: e._id, status: 'scheduled' }, { status: 'alerted', alertSentAt: now });
    if (!claimed.modifiedCount) continue;
    const people = await User.aggregate([
      { $geoNear: { near: e.location, distanceField: 'meters', maxDistance: maxMatchRadiusKm * 1000, spherical: true, query: { role: { $in: ['ngo', 'volunteer'] }, isActive: true, verificationStatus: 'approved', ...sameWorld(e) } } },
      { $match: { $or: [{ role: 'ngo', ...(e.foodType !== 'veg' && { 'ngo.acceptsNonVeg': true }) }, { role: 'volunteer', 'volunteer.isAvailable': true }] } },
      { $limit: 60 },
      { $project: { meters: 1 } },
    ]);
    const meals = Math.round(e.guests * SURPLUS_SHARE);
    await Promise.all(people.map((p) => notify(p._id, 'event_soon', { name: e.name, meals, km: Number((p.meters / 1000).toFixed(1)) }, '/app/offers')));
    await notify(e.donor, 'event_host', { name: e.name }, `/app/donate?event=${e._id}`);
    await Event.updateOne({ _id: e._id }, { alertedCount: people.length });
  }
}
