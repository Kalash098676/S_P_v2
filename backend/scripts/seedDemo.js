/**
 * Deletes everything in the database, then adds demo data.
 * Runs on local databases. A hosted one needs ALLOW_DEMO_SEED=true and a
 * database name containing "demo", so it can never reach the real data.
 */
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { connectDb, dbNameOf, isHostedUri } from '../src/config/db.js';
import { Complaint, Donation, Event, Fridge, ImpactRecord, Rating, TrustEvent, User, UserBadge, Verification } from '../src/models/index.js';
import { hashPassword } from '../src/modules/auth/routes.js';
import { BADGES } from '../src/modules/impact/service.js';
import { point } from '../src/utils/geo.js';
import { DAY, HOUR } from '../src/utils/time.js';

export const DEMO_PASSWORD = 'Demo@12345';

// Fixed sequence, so every seed gives the same demo.
let state = 7;
const rand = () => { state = (state * 16807) % 2147483647; return state / 2147483647; };
const pick = (a) => a[Math.floor(rand() * a.length)];
const near = ([lng, lat], d = 0.05) => point(lng + (rand() - 0.5) * d, lat + (rand() - 0.5) * d);

export const CITIES = { Delhi: [77.209, 28.6139], Mumbai: [72.8777, 19.076], Bengaluru: [77.5946, 12.9716], Jaipur: [75.7873, 26.9124], Lucknow: [80.9462, 26.8467], Pune: [73.8567, 18.5204] };
const MEALS = ['Dal, rice and roti', 'Veg biryani', 'Chole and puri', 'Idli and sambar', 'Paneer curry and naan', 'Rajma chawal', 'Pav bhaji', 'Khichdi'];

/** Throws unless this database may be wiped and filled with demo data. */
export function assertSeedAllowed(uri, allow) {
  if (!isHostedUri(uri)) return;
  if (allow !== 'true') throw new Error('Refusing to seed: MONGO_URI is a hosted database. For a separate demo database, also set ALLOW_DEMO_SEED=true.');
  if (!/demo/i.test(dbNameOf(uri))) throw new Error(`Refusing to seed: the hosted database is called "${dbNameOf(uri) || 'test'}". Its name must contain "demo", for example shareplate_demo.`);
}

export async function seedDemo() {
  assertSeedAllowed(env.MONGO_URI, process.env.ALLOW_DEMO_SEED);
  if (mongoose.connection.readyState !== 1) await connectDb(env.MONGO_URI);
  if (isHostedUri(env.MONGO_URI) && mongoose.connection.name !== dbNameOf(env.MONGO_URI)) throw new Error('Refusing to seed: connected to a different database than MONGO_URI names.');
  await Promise.all(Object.values(mongoose.models).map((m) => m.deleteMany({})));

  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const make = (role, email, name, city, extra = {}) => User.create({
    name, email, role, passwordHash, emailVerified: true, city, address: `${10 + Math.floor(rand() * 80)} Main Road, ${city}`, location: near(CITIES[city]),
    verificationStatus: ['ngo', 'volunteer'].includes(role) ? 'approved' : 'none', trustScore: 65 + Math.floor(rand() * 30), phone: '9876543210', ...extra,
  });
  const admin = await make('admin', 'admin@demo.in', 'Demo Admin', 'Delhi');
  const donor = await make('donor', 'donor@demo.in', 'Saffron Kitchen', 'Delhi', { donorType: 'restaurant' });
  const ngo = await make('ngo', 'ngo@demo.in', 'Kavita Sharma', 'Delhi', { ngo: { orgName: 'Annapurna Trust', registrationNo: 'DL/2015/0093', dailyCapacity: 250 } });
  const volunteer = await make('volunteer', 'volunteer@demo.in', 'Arjun Mehta', 'Delhi', { volunteer: { isAvailable: true, vehicle: 'motorbike' } });
  const pending = await make('ngo', 'newngo@demo.in', 'Imran Ali', 'Delhi', { verificationStatus: 'pending', ngo: { orgName: 'Roti Circle', registrationNo: 'DL/2024/0411' } });
  await Verification.create({ user: pending._id, documents: [], status: 'pending', submittedAt: new Date(), history: [{ status: 'pending' }] });
  await Verification.create([ngo, volunteer].map((u) => ({ user: u._id, documents: [], status: 'approved', submittedAt: new Date(Date.now() - 60 * DAY), history: [{ status: 'pending' }, { status: 'approved', by: admin._id }] })));

  const teams = [{ city: 'Delhi', donor, ngo, volunteer }];
  // Delhi has one NGO, so the demo donation always reaches ngo@demo.in.
  for (const city of Object.keys(CITIES).filter((c) => c !== 'Delhi')) {
    const slug = city.toLowerCase();
    teams.push({
      city,
      donor: await make('donor', `donor.${slug}@demo.in`, `${city} Banquets`, city, { donorType: pick(['hotel', 'caterer', 'hostel']) }),
      ngo: await make('ngo', `ngo.${slug}@demo.in`, `${city} Coordinator`, city, { ngo: { orgName: `${city} Seva Rasoi`, registrationNo: `REG-${slug}`, dailyCapacity: 300 } }),
      volunteer: await make('volunteer', `volunteer.${slug}@demo.in`, `${pick(['Riya', 'Dev', 'Sana', 'Kabir'])} ${pick(['Nair', 'Khan', 'Das', 'Patil'])}`, city, { volunteer: { isAvailable: true, vehicle: pick(['motorbike', 'car']) } }),
    });
  }

  const donations = [];
  const impacts = [];
  for (let day = 45; day >= 1; day -= 1) {
    const t0 = new Date(Date.now() - day * DAY);
    const weekend = [0, 6].includes(t0.getDay());
    for (const team of teams) {
      // The main demo donor gives on most days, so the forecast has data.
      if (rand() > (team.donor === donor ? 0.8 : 0.35)) continue;
      const at = new Date(t0);
      at.setHours(pick([13, 14, 21, 21, 22, 22]), Math.floor(rand() * 60), 0, 0);
      if (at > new Date()) continue;
      const servings = Math.round(20 + rand() * 25 + (weekend ? 25 : 0));
      const kg = Math.round(servings * 4) / 10;
      const end = new Date(at.getTime() + 2 * HOUR);
      const failed = rand() < 0.12;
      const _id = new mongoose.Types.ObjectId();
      const done = failed ? ['posted', 'expired'] : ['posted', 'matched', 'accepted', 'volunteer_assigned', 'picked_up', 'delivered', 'completed'];
      donations.push({
        _id, donor: team.donor._id, title: pick(MEALS), quantityKg: kg, servings, foodType: 'veg', allergens: pick([[], ['gluten'], ['dairy']]), items: [], photos: [],
        pickupFrom: at, pickupUntil: end, safeUntil: end, expiresAt: end, address: team.donor.address, city: team.city, location: team.donor.location,
        status: done.at(-1), statusHistory: done.map((status, i) => ({ status, at: new Date(at.getTime() + i * 12 * 60_000) })),
        ...(!failed && { ngo: team.ngo._id, volunteer: team.volunteer._id }), createdAt: at, updatedAt: end,
      });
      if (!failed) {
        impacts.push({
          donation: _id, donor: team.donor._id, ngo: team.ngo._id, volunteer: team.volunteer._id, city: team.city, meals: servings, kg, co2eKg: kg * 2.5, waterL: kg * 1000,
          certificateId: `SP-${crypto.randomBytes(6).toString('hex').toUpperCase()}`, createdAt: end, updatedAt: end,
        });
      }
    }
  }
  await Donation.insertMany(donations, { timestamps: false });
  await ImpactRecord.insertMany(impacts, { timestamps: false });

  for (const team of teams) {
    for (const role of ['donor', 'ngo', 'volunteer']) {
      const mine = impacts.filter((i) => String(i[role]) === String(team[role]._id));
      const total = { rescues: mine.length, meals: mine.reduce((s, i) => s + i.meals, 0), co2eKg: mine.reduce((s, i) => s + i.co2eKg, 0) };
      await UserBadge.insertMany(BADGES.filter((b) => total[b.field] >= b.goal).map((b) => ({ user: team[role]._id, badge: b.id })));
    }
  }
  for (const [u, reasons] of [[volunteer, [['pickup_on_time', 2], ['delivery_completed', 3], ['rating_5', 2], ['task_released', -4]]], [donor, [['donation_completed', 2], ['rating_4', 1]]], [ngo, [['receipt_confirmed', 1], ['rating_5', 2]]]]) {
    let score = u.trustScore - reasons.reduce((s, [, d]) => s + d, 0);
    await TrustEvent.insertMany(reasons.map(([reason, delta], i) => { score += delta; const at = new Date(Date.now() - (reasons.length - i) * DAY); return { user: u._id, reason, delta, scoreAfter: score, createdAt: at, updatedAt: at }; }), { timestamps: false });
  }
  const last = impacts.filter((i) => i.donor === donor._id).at(-1);
  if (last) await Rating.create({ donation: last.donation, from: ngo._id, to: donor._id, stars: 5, comment: 'Well packed and still warm.' });

  for (const t of teams.slice(1, 5)) {
    const end = new Date(Date.now() + (2 + rand() * 4) * HOUR);
    await Donation.create({
      donor: t.donor._id, title: pick(MEALS), quantityKg: 12, servings: 30, foodType: 'veg', pickupFrom: new Date(), pickupUntil: end, safeUntil: end, expiresAt: end,
      address: t.donor.address, city: t.city, location: t.donor.location, statusHistory: [{ status: 'posted' }],
    });
  }
  const fridges = [];
  for (const [city, c] of Object.entries(CITIES)) for (const n of [1, 2]) fridges.push({ name: `${city} community fridge ${n}`, address: `${pick(['Metro gate', 'Temple road', 'Market square', 'Park entrance'])}, ${city}`, location: near(c, 0.07), status: pick(['stocked', 'low', 'empty']) });
  await Fridge.insertMany(fridges);
  await Event.create({ donor: donor._id, name: 'Mehra wedding', type: 'wedding', guests: 350, foodType: 'veg', startsAt: new Date(Date.now() + HOUR), endsAt: new Date(Date.now() + 5 * HOUR), address: 'Lotus Lawns, Delhi', location: near(CITIES.Delhi) });
  await Complaint.create({ raisedBy: ngo._id, against: donor._id, donation: last?.donation, category: 'wrong_info', description: 'Fewer servings than listed. We received about 25 instead of 40.' });

  console.log(`Demo data ready. Log in with donor@demo.in, ngo@demo.in, volunteer@demo.in or admin@demo.in, password ${DEMO_PASSWORD}`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { await seedDemo(); } catch (err) { console.error(err.message); process.exitCode = 1; }
  await mongoose.disconnect();
}
