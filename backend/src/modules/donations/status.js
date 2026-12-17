import { Donation } from '../../models/index.js';
import { emitTo } from '../../realtime/io.js';

export const partiesOf = (d) => [d.donor, d.ngo, d.volunteer].filter(Boolean).map((u) => u._id ?? u);

/**
 * The only way a donation changes status. The filter on the current status
 * makes each step atomic: of two competing requests, one gets null.
 */
export async function transition(id, from, to, { set = {}, unset, by, note, where = {} } = {}) {
  const d = await Donation.findOneAndUpdate(
    { _id: id, status: { $in: [from].flat() }, ...where },
    {
      $set: { status: to, ...set },
      ...(unset && { $unset: Object.fromEntries(unset.map((k) => [k, 1])) }),
      $push: { statusHistory: { status: to, at: new Date(), by, note } },
    },
    { returnDocument: 'after' },
  );
  if (d) emitTo(partiesOf(d), 'donation:status', { id: String(d._id), status: to });
  return d;
}

export const linkTo = (d) => `/app/donations/${d._id ?? d}`;
