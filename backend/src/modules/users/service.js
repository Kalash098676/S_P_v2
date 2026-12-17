import { point } from '../../utils/geo.js';

/** What a signed-in user may see about themselves. */
export const toMe = (u) => ({
  id: String(u._id),
  name: u.name,
  email: u.email,
  phone: u.phone,
  role: u.role,
  donorType: u.donorType,
  language: u.language,
  address: u.address,
  city: u.city,
  location: u.location?.coordinates ? { lng: u.location.coordinates[0], lat: u.location.coordinates[1] } : null,
  trustScore: u.trustScore,
  verificationStatus: u.verificationStatus,
  createdAt: u.createdAt,
  ...(u.role === 'ngo' && {
    ngo: {
      orgName: u.ngo?.orgName,
      registrationNo: u.ngo?.registrationNo,
      dailyCapacity: u.ngo?.dailyCapacity,
      acceptsNonVeg: u.ngo?.acceptsNonVeg,
      serviceRadiusKm: u.ngo?.serviceRadiusKm,
    },
  }),
  ...(u.role === 'volunteer' && {
    volunteer: { vehicle: u.volunteer?.vehicle, isAvailable: u.volunteer?.isAvailable, activeTask: u.volunteer?.activeTask ?? null },
  }),
});

export function applyLocation(user, location) {
  if (location) user.location = point(location.lng, location.lat);
}
