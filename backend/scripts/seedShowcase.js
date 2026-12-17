/**
 * Adds showcase data next to the real data. It only ever adds records, and
 * marks each one demo: true so unseedShowcase.js can find them all again.
 */
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { connectDb } from '../src/config/db.js';
import { CustodyEvent, DeliveryTask, Donation, Fridge, ImpactRecord, Offer, Rating, TrustEvent, User, UserBadge, Verification } from '../src/models/index.js';
import { getSettings } from '../src/modules/admin/settings.js';
import { hashPassword } from '../src/modules/auth/routes.js';
import { BADGES, impactOf, newCertificateId } from '../src/modules/impact/service.js';
import { scoreNgo, scoreVolunteer } from '../src/modules/matching/score.js';
import { TRUST_RULES } from '../src/modules/trust/service.js';
import { distanceKm, point } from '../src/utils/geo.js';
import { DAY, HOUR, MIN, istDay, istDayStart } from '../src/utils/time.js';
import { CITIES } from './seedDemo.js';
import { confirmTarget, countDemo, printCounts, removeDemo } from './unseedShowcase.js';

export const DEMO_DOMAIN = 'demo.shareplate.invalid'; // ".invalid" can never receive email
const HISTORY = { completed: 100, expired: 8, cancelled: 6 };

// Fixed sequence, so every run has the same shape.
let state = 11;
const rand = () => { state = (state * 16807) % 2147483647; return state / 2147483647; };
const between = (a, b) => a + rand() * (b - a);
const pick = (a) => a[Math.floor(rand() * a.length)];
const near = ([lng, lat], d = 0.06) => point(lng + (rand() - 0.5) * d, lat + (rand() - 0.5) * d);
const newId = () => new mongoose.Types.ObjectId();
const later = (d, minutes) => new Date(d.getTime() + minutes * MIN);

// Every name says "Demo", so nobody takes these for real people or places.
const DONORS = [
  ['Delhi', 'Saffron Kitchen (Demo)', 'restaurant'], ['Delhi', 'Meera Demo', 'individual'],
  ['Mumbai', 'Sea Breeze Caterers (Demo)', 'caterer'], ['Mumbai', 'Blue Door Cafe (Demo)', 'restaurant'],
  ['Bengaluru', 'Silver Oak Hostel (Demo)', 'hostel'], ['Bengaluru', 'Ravi Demo', 'individual'],
  ['Jaipur', 'Pink Courtyard Hotel (Demo)', 'hotel'], ['Jaipur', 'Desert Rose Caterers (Demo)', 'caterer'],
  ['Lucknow', 'Nawabi Plate (Demo)', 'restaurant'], ['Lucknow', 'Gomti Hostel Mess (Demo)', 'hostel'],
  ['Pune', 'Hilltop Banquets (Demo)', 'caterer'], ['Pune', 'Nisha Demo', 'individual'],
];
const NGOS = [
  ['Delhi', 'Full Thali Trust (Demo)'], ['Delhi', 'Roti Bridge (Demo)'], ['Mumbai', 'Harbour Meals (Demo)'], ['Mumbai', 'Shared Tiffin (Demo)'],
  ['Bengaluru', 'Garden City Seva (Demo)'], ['Jaipur', 'Amber Food Circle (Demo)'], ['Lucknow', 'Dastarkhwan Trust (Demo)'], ['Pune', 'Sahyadri Rasoi (Demo)'],
];
const VOLUNTEERS = { Delhi: ['Arjun', 'Sana', 'Dev'], Mumbai: ['Riya', 'Kabir', 'Tara'], Bengaluru: ['Anand', 'Leela', 'Farah'], Jaipur: ['Mohan', 'Isha'], Lucknow: ['Zoya', 'Aman'], Pune: ['Neha', 'Omkar'] };
const MEALS = [
  ['Dal, rice and roti', 'veg', ['gluten']], ['Veg biryani', 'veg', []], ['Chole and puri', 'veg', ['gluten']], ['Idli and sambar', 'veg', []], ['Paneer curry and naan', 'veg', ['gluten', 'dairy']],
  ['Rajma chawal', 'veg', []], ['Pav bhaji', 'veg', ['gluten', 'dairy']], ['Khichdi', 'veg', []], ['Egg curry and rice', 'egg', ['egg']], ['Chicken biryani', 'nonveg', []],
];
const COMMENTS = { 5: ['Well packed and still warm.', 'On time and very helpful.', 'Exactly as described.'], 4: ['Good food, slightly late.', 'Smooth handover.'], 3: ['A little less than listed.'] };

function buildPeople(now, loginHash, otherHash) {
  const users = [];
  const add = (role, city, name, login, extra = {}) => {
    const createdAt = new Date(now.getTime() - between(92, 120) * DAY);
    const u = {
      _id: newId(), demo: true, role, name, email: `${login}@${DEMO_DOMAIN}`, passwordHash: login === role ? loginHash : otherHash,
      emailVerified: true, city, address: `Demo address, ${city}`, location: near(CITIES[city]), trustScore: 70,
      verificationStatus: ['ngo', 'volunteer'].includes(role) ? 'approved' : 'none', createdAt, updatedAt: createdAt, ...extra,
    };
    users.push(u);
    return u;
  };
  const numbered = (role, i) => (i ? `${role}${i + 1}` : role); // the first of each role is a login
  const admin = add('admin', 'Delhi', 'Demo Admin', 'admin');
  const donors = DONORS.map(([city, name, donorType], i) => add('donor', city, name, numbered('donor', i), { donorType }));
  const ngos = NGOS.map(([city, orgName], i) => add('ngo', city, 'Demo Coordinator', numbered('ngo', i), {
    ngo: { orgName, registrationNo: `DEMO-${String(i + 1).padStart(3, '0')}`, dailyCapacity: pick([250, 300, 350]), acceptsNonVeg: true, serviceRadiusKm: 15 },
  }));
  const volunteers = Object.entries(VOLUNTEERS).flatMap(([city, names]) => names.map((n) => [city, n]))
    .map(([city, n], i) => add('volunteer', city, `${n} Demo`, numbered('volunteer', i), { volunteer: { vehicle: pick(['motorbike', 'motorbike', 'car', 'van']), isAvailable: true, activeTask: null } }));
  return { users, admin, donors, ngos, volunteers };
}

/** Works out every record in memory first, so nothing is written if this fails. */
export function buildShowcase({ now, settings, loginHash, otherHash }) {
  state = 11;
  const { users, admin, donors, ngos, volunteers } = buildPeople(now, loginHash, otherHash);
  const out = { donations: [], offers: [], tasks: [], custody: [], impacts: [], ratings: [], badges: [], trust: [] };
  const trustLog = [];
  const busy = new Map(); // volunteer -> [[from, to]]
  const reserved = new Map(); // "ngo day" -> meals
  const local = (list, city) => list.filter((u) => u.city === city);

  /** One donation and everything the real flow records for it. Returns false if nobody was free. */
  function rescue(donor, start, outcome, openHours = 3) {
    const [title, foodType, allergens] = pick(MEALS);
    const servings = Math.round(donor.donorType === 'individual' ? between(8, 25) : between(25, 70));
    const pickupUntil = later(start, openHours * 60);
    const d = {
      _id: newId(), demo: true, donor: donor._id, title, items: [], photos: [], quantityKg: Math.round(servings * 4) / 10, servings, foodType, allergens,
      pickupFrom: start, pickupUntil, safeUntil: later(pickupUntil, 60), expiresAt: pickupUntil, address: donor.address, city: donor.city, location: donor.location,
      allowFridge: true, source: pick(['manual', 'manual', 'photo', 'voice']), createdAt: start,
    };
    const history = [{ status: 'posted', at: start, by: donor._id }];
    const save = () => { out.donations.push({ ...d, status: history.at(-1).status, statusHistory: history, updatedAt: history.at(-1).at }); return true; };
    if (outcome === 'posted') return save();

    const matched = later(start, between(0.5, 2));
    history.push({ status: 'matched', at: matched });
    if (outcome === 'expired') { history.push({ status: 'expired', at: pickupUntil }); return save(); }
    if (outcome === 'cancelled') { d.cancelReason = 'The food was eaten at the venue'; history.push({ status: 'cancelled', at: later(matched, between(4, 9)), by: donor._id }); return save(); }

    const accepted = later(matched, between(2, 8));
    const assigned = later(accepted, between(1, 4));
    const collected = later(assigned, between(8, 18));
    const delivered = later(collected, between(8, 18));
    const completed = later(delivered, between(2, 6));
    const unfinished = outcome !== 'completed';
    const day = istDay(accepted);
    const free = (v) => !(busy.get(v) ?? []).some(([a, b]) => assigned < b && delivered > a);
    const kmTo = (u) => distanceKm(donor.location.coordinates, u.location.coordinates);
    const ngoChoice = local(ngos, donor.city).map((u) => {
      const left = u.ngo.dailyCapacity - (reserved.get(`${u._id} ${day}`) ?? 0);
      const s = scoreNgo({ distanceKm: kmTo(u), minutesLeft: openHours * 60, capacityLeft: left, servings, trustScore: u.trustScore, maxKm: settings.maxMatchRadiusKm, weights: settings.weights });
      return s && { u, ...s };
    }).filter(Boolean);
    const volunteerChoice = local(volunteers, donor.city).filter(free).map((u) => {
      const s = scoreVolunteer({ distanceKm: kmTo(u), vehicle: u.volunteer.vehicle, quantityKg: d.quantityKg, trustScore: u.trustScore, maxKm: settings.maxMatchRadiusKm });
      return s && { u, ...s };
    }).filter(Boolean);
    if (!ngoChoice.length || !volunteerChoice.length) return false;
    // Active rescues go to the first of each, so the demo logins have one to show.
    const ngo = unfinished ? ngoChoice[0] : pick(ngoChoice);
    const vol = unfinished ? volunteerChoice[0] : pick(volunteerChoice);
    const people = { ngo: ngo.u._id, volunteer: vol.u._id };
    reserved.set(`${ngo.u._id} ${day}`, (reserved.get(`${ngo.u._id} ${day}`) ?? 0) + servings);
    busy.set(vol.u, [...(busy.get(vol.u) ?? []), [assigned, unfinished ? new Date(8.64e15) : delivered]]);

    const task = { _id: newId(), demo: true, donation: d._id, ...people, nonce: crypto.randomBytes(16).toString('hex'), status: 'picked_up', pickedUpAt: collected, createdAt: assigned, updatedAt: collected };
    const offer = (kind, c, at, answered, minutes) => out.offers.push({
      demo: true, donation: d._id, recipient: c.u._id, kind, score: c.score, breakdown: c.breakdown, distanceKm: Number(kmTo(c.u).toFixed(1)),
      status: 'accepted', expiresAt: later(at, minutes), createdAt: at, updatedAt: answered,
    });
    offer('ngo', ngo, matched, accepted, settings.ngoOfferMinutes);
    offer('volunteer', vol, accepted, assigned, settings.volunteerOfferMinutes);
    const proof = (step, actor, at, method, location) => out.custody.push({ demo: true, donation: d._id, step, actor, method, at, ...(location && { location }) });
    const trust = (user, reason, at) => trustLog.push({ user, reason, at, donation: d._id });
    Object.assign(d, people, { task: task._id });
    history.push({ status: 'accepted', at: accepted, by: people.ngo }, { status: 'volunteer_assigned', at: assigned, by: people.volunteer }, { status: 'picked_up', at: collected, by: people.volunteer });
    proof('pickup', people.volunteer, collected, pick(['otp', 'qr']), donor.location);
    trust(people.volunteer, 'pickup_on_time', collected);
    out.tasks.push(task);
    if (outcome === 'picked_up') { vol.u.volunteer.activeTask = task._id; return save(); }

    Object.assign(task, { status: 'delivered', deliveredAt: delivered, updatedAt: delivered });
    history.push({ status: 'delivered', at: delivered, by: people.volunteer });
    proof('delivery', people.volunteer, delivered, pick(['otp', 'qr']), ngo.u.location);
    trust(people.volunteer, 'delivery_completed', delivered);
    if (outcome === 'delivered') return save();

    history.push({ status: 'completed', at: completed, by: people.ngo });
    proof('completion', people.ngo, completed, 'confirm');
    trust(donor._id, 'donation_completed', completed);
    trust(people.ngo, 'receipt_confirmed', completed);
    out.impacts.push({ demo: true, donation: d._id, donor: donor._id, ...people, city: d.city, ...impactOf(d, settings), certificateId: newCertificateId(), createdAt: completed, updatedAt: completed });
    for (const [from, to, chance] of [[people.ngo, donor._id, 0.65], [people.ngo, people.volunteer, 0.5], [donor._id, people.volunteer, 0.25]]) {
      if (rand() > chance) continue;
      const stars = pick([5, 5, 5, 5, 5, 5, 4, 4, 4, 3]);
      const at = new Date(Math.min(now, later(completed, between(5, 300))));
      out.ratings.push({ demo: true, donation: d._id, from, to, stars, ...(rand() < 0.5 && { comment: pick(COMMENTS[stars]) }), createdAt: at, updatedAt: at });
      trust(to, `rating_${stars}`, at);
    }
    return save();
  }

  // Already collected, so these stay active: only food that is still waiting can expire.
  for (const [city, status] of [['Delhi', 'picked_up'], ['Mumbai', 'picked_up'], ['Bengaluru', 'picked_up'], ['Jaipur', 'delivered']]) {
    if (!rescue(local(donors, city)[0], later(now, -60), status)) throw new Error('Could not plan the active demo rescues');
  }
  // Still open. The site handles these like any other donation, so they end within hours.
  for (const [city, hours] of [['Lucknow', 6], ['Pune', 8]]) rescue(local(donors, city)[0], later(now, -5), 'posted', hours);

  const today = istDayStart(now);
  const daysThisMonth = Number(istDay(now).slice(8)) - 1;
  const startOn = (daysAgo) => {
    const at = istDayStart(new Date(now.getTime() - daysAgo * DAY)).getTime() + (pick([9, 13, 14, 15, 20, 21, 21, 22]) + rand()) * HOUR;
    return new Date(Math.min(at, now.getTime() - 5 * HOUR));
  };
  for (const [outcome, n] of Object.entries(HISTORY)) {
    for (let i = 0; i < n; i += 1) {
      let done = false;
      for (let tries = 0; !done && tries < 200; tries += 1) {
        // Donors take turns, with the demo login giving more often for its forecast.
        const donor = i % 8 === 0 ? donors[0] : donors[(i + tries) % donors.length];
        let start;
        if (outcome === 'completed' && i < 3 && now - today > HOUR && tries < 100) start = later(new Date(today.getTime() + (now - today) * between(0.5, 0.95)), -60); // finished today
        else if (outcome === 'completed' && i < 35 && daysThisMonth) start = startOn(Math.ceil(rand() * daysThisMonth)); // finished this month
        else start = startOn(Math.ceil(between(0, 89)));
        done = rescue(donor, start, outcome);
      }
      if (!done) throw new Error('Could not plan the demo rescues');
    }
  }

  // Scores and badges follow the order in which things happened, as in the app.
  const byId = new Map(users.map((u) => [String(u._id), u]));
  for (const e of trustLog.sort((a, b) => a.at - b.at)) {
    const delta = TRUST_RULES[e.reason];
    if (!delta) continue;
    const u = byId.get(String(e.user));
    u.trustScore = Math.max(0, Math.min(100, u.trustScore + delta));
    out.trust.push({ demo: true, user: e.user, reason: e.reason, delta, scoreAfter: u.trustScore, donation: e.donation, createdAt: e.at, updatedAt: e.at });
  }
  const totals = new Map();
  for (const r of [...out.impacts].sort((a, b) => a.createdAt - b.createdAt)) {
    for (const user of [r.donor, r.ngo, r.volunteer]) {
      const t = totals.get(String(user)) ?? { rescues: 0, meals: 0, co2eKg: 0, owned: new Set() };
      t.rescues += 1;
      t.meals += r.meals;
      t.co2eKg += r.co2eKg;
      totals.set(String(user), t);
      for (const b of BADGES.filter((x) => t[x.field] >= x.goal && !t.owned.has(x.id))) {
        t.owned.add(b.id);
        out.badges.push({ demo: true, user, badge: b.id, awardedAt: r.createdAt });
      }
    }
  }
  for (const u of ngos) Object.assign(u.ngo, { reservedDay: istDay(now), reservedMeals: reserved.get(`${u._id} ${istDay(now)}`) ?? 0 });

  const verifications = [...ngos, ...volunteers].map((u) => {
    const approved = new Date(u.createdAt.getTime() + DAY);
    return { demo: true, user: u._id, documents: [], status: 'approved', submittedAt: u.createdAt, history: [{ status: 'pending', at: u.createdAt }, { status: 'approved', by: admin._id, at: approved }], createdAt: u.createdAt, updatedAt: approved };
  });
  const fridges = Object.entries(CITIES).map(([city, c]) => ({
    demo: true, name: `${city} community fridge (Demo)`, address: `Demo location, ${city}`, location: near(c), status: pick(['stocked', 'low', 'empty']), createdAt: new Date(now.getTime() - 90 * DAY), updatedAt: now,
  }));
  return { users, verifications, fridges, ...out };
}

/** Adds the showcase data and returns the login password, or null if demo data is already there. */
export async function seedShowcase({ now = new Date(), reset = false } = {}) {
  const existing = await countDemo();
  if (Object.keys(existing).length) {
    if (!reset) return null;
    console.log('\nRemoving the old demo records:');
    printCounts((await removeDemo()).removed);
  }
  const password = `${crypto.randomBytes(12).toString('base64url')}-${crypto.randomInt(100, 1000)}`;
  const [settings, loginHash, otherHash] = await Promise.all([getSettings(), hashPassword(password), hashPassword(crypto.randomBytes(24).toString('base64url'))]);
  const data = buildShowcase({ now, settings, loginHash, otherHash });
  try {
    // Donations go in late: the live site starts working on open ones at once.
    for (const [model, docs] of [
      [User, data.users], [Verification, data.verifications], [Fridge, data.fridges], [DeliveryTask, data.tasks], [Offer, data.offers], [CustodyEvent, data.custody],
      [TrustEvent, data.trust], [UserBadge, data.badges], [Rating, data.ratings], [Donation, data.donations], [ImpactRecord, data.impacts],
    ]) await model.insertMany(docs, { timestamps: false });
  } catch (err) {
    await removeDemo();
    throw new Error(`Seeding failed, so the demo records were removed again: ${err.message}`);
  }
  return password;
}

async function main() {
  const reset = process.argv.includes('--reset');
  await confirmTarget(env.MONGO_URI, { action: reset ? 'replace the DEMO records with fresh ones. Real records are not touched.' : 'add DEMO records. Nothing existing is changed or deleted.' });
  await connectDb(env.MONGO_URI);
  const password = await seedShowcase({ reset });
  console.log(password ? '\nAdded:' : '\nDemo data is already there, so nothing was added. To replace it, run: npm run reset:showcase\n');
  printCounts(await countDemo());
  if (password) console.log(`\nDemo logins (the password is shown only now, so save it):\n${['admin', 'donor', 'ngo', 'volunteer'].map((r) => `  ${r}@${DEMO_DOMAIN}`).join('\n')}\n  Password: ${password}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { await main(); } catch (err) { console.error(`\n${err.message}`); process.exitCode = 1; }
  await mongoose.disconnect();
}
