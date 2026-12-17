import { Offer, Rating } from '../../models/index.js';
import { forbidden } from '../../utils/errors.js';
import { roundCoords } from '../../utils/geo.js';

export const POPULATE = [
  { path: 'donor', select: 'name donorType phone trustScore' },
  { path: 'ngo', select: 'name ngo.orgName phone trustScore address location' },
  { path: 'volunteer', select: 'name phone trustScore volunteer.vehicle' },
  { path: 'fridge', select: 'name address location status' },
  { path: 'task', select: 'status pickedUpAt deliveredAt' },
];
const same = (a, b) => Boolean(a && b) && String(a._id ?? a) === String(b._id ?? b);
const coords = (p) => p?.coordinates && { lng: p.coordinates[0], lat: p.coordinates[1] };

export function relation(d, user) {
  if (user.role === 'admin') return 'admin';
  if (same(d.donor, user)) return 'donor';
  if (same(d.ngo, user)) return 'ngo';
  if (same(d.volunteer, user)) return 'volunteer';
  return null;
}

const person = (u, withPhone) => u && {
  id: String(u._id), name: u.ngo?.orgName ?? u.name, trustScore: u.trustScore,
  ...(u.donorType && { type: u.donorType }),
  ...(withPhone && { phone: u.phone }),
};

/** Short form for lists. */
export const toCard = (d) => ({
  id: String(d._id), title: d.title, photos: d.photos.slice(0, 1), servings: d.servings, quantityKg: d.quantityKg, foodType: d.foodType,
  status: d.status, pickupUntil: d.pickupUntil, safeUntil: d.safeUntil, expiresAt: d.expiresAt, createdAt: d.createdAt, city: d.city,
  donor: d.donor?.name, ngo: d.ngo?.ngo?.orgName ?? d.ngo?.name, fridge: d.fridge?.name, volunteer: d.volunteer?.name,
});

/** Full view. Contact details and exact places only for people on this rescue. */
export async function toDetail(d, user) {
  let rel = relation(d, user);
  if (!rel) {
    const offered = await Offer.exists({ donation: d._id, recipient: user._id, status: 'pending' });
    if (!offered) throw forbidden('Only people on this rescue can see it');
    rel = 'offered';
  }
  const exact = rel !== 'offered';
  const open = ['volunteer_assigned', 'picked_up', 'delivered'].includes(d.status);
  const [lng, lat] = exact ? d.location.coordinates : roundCoords(d.location.coordinates);
  const rated = d.status === 'completed' && exact ? (await Rating.find({ donation: d._id, from: user._id }).distinct('to')).map(String) : [];
  const { status } = d;
  return {
    ...toCard(d),
    photos: d.photos, items: d.items, allergens: d.allergens, notes: d.notes, pickupFrom: d.pickupFrom, source: d.source, allowFridge: d.allowFridge,
    lng, lat, exact,
    address: exact ? d.address : undefined,
    relation: rel,
    donor: person(d.donor, rel === 'admin' || (exact && open)),
    ngo: person(d.ngo, rel === 'admin' || (exact && open)),
    volunteer: person(d.volunteer, rel === 'admin' || (exact && open)),
    drop: exact ? (d.ngo && { ...coords(d.ngo.location), name: d.ngo.ngo?.orgName ?? d.ngo.name, address: d.ngo.address }) ?? (d.fridge && { ...coords(d.fridge.location), name: d.fridge.name, address: d.fridge.address, fridge: true }) : undefined,
    taskId: d.task ? String(d.task._id) : undefined,
    aiEstimate: ['donor', 'admin'].includes(rel) ? d.aiEstimate : undefined,
    cancelReason: d.cancelReason,
    rated,
    can: {
      cancel: (rel === 'donor' || rel === 'admin') && ['posted', 'matched', 'accepted', 'volunteer_assigned'].includes(status),
      edit: rel === 'donor' && ['posted', 'matched'].includes(status),
      showCode: (rel === 'donor' && status === 'volunteer_assigned' && 'pickup') || (rel === 'ngo' && status === 'picked_up' && 'delivery') || null,
      pickup: rel === 'volunteer' && status === 'volunteer_assigned',
      deliver: rel === 'volunteer' && status === 'picked_up',
      release: rel === 'volunteer' && status === 'volunteer_assigned',
      complete: rel === 'ngo' && status === 'delivered',
      track: ['donor', 'ngo', 'volunteer', 'admin'].includes(rel) && ['volunteer_assigned', 'picked_up'].includes(status),
      reassign: rel === 'admin' && ['accepted', 'volunteer_assigned'].includes(status),
      rate: status === 'completed' && ['donor', 'ngo', 'volunteer'].includes(rel),
    },
  };
}
