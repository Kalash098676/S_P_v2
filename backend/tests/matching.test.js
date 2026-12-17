import { after, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { food, inHours, makeNgo, makeUser, makeVolunteer, north, resetDb, startDb, stopDb } from './helpers.js';

const { scoreNgo, scoreVolunteer } = await import('../src/modules/matching/score.js');
const { runSweep } = await import('../src/jobs/sweeper.js');
const { Donation, Fridge, Offer, TrustEvent, User, Notification } = await import('../src/models/index.js');

before(startDb);
after(stopDb);
beforeEach(resetDb);

const weights = { distance: 0.4, time: 0.2, capacity: 0.2, trust: 0.2 };
const base = { distanceKm: 2, minutesLeft: 300, capacityLeft: 200, servings: 30, trustScore: 70, maxKm: 25, weights };
const offersOf = async (u) => (await u.get('/offers').expect(200)).body.offers;
const status = async (id) => (await Donation.findById(id)).status;
const give = async (donor, extra) => (await donor.post('/donations', food(extra)).expect(201)).body.donation;

test('score: nearer, more trusted and roomier NGOs rank higher', () => {
  const s = (x) => scoreNgo({ ...base, ...x }).score;
  assert.ok(s({}) > s({ distanceKm: 15 }));
  assert.ok(s({ trustScore: 95 }) > s({ trustScore: 30 }));
  assert.ok(s({ capacityLeft: 100 }) > s({ capacityLeft: 31 }));
  assert.equal(scoreNgo({ ...base, capacityLeft: 29 }), null);
  assert.equal(scoreNgo({ ...base, distanceKm: 26 }), null);
  assert.equal(scoreNgo({ ...base, distanceKm: 10, minutesLeft: 40 }), null);
});

test('score: volunteers on foot get short, light pickups only', () => {
  const v = { distanceKm: 1, vehicle: 'walk', quantityKg: 5, trustScore: 70, maxKm: 25 };
  assert.ok(scoreVolunteer(v));
  assert.equal(scoreVolunteer({ ...v, distanceKm: 3 }), null);
  assert.equal(scoreVolunteer({ ...v, quantityKg: 20 }), null);
});

test('offers go to the best NGO, then fall back when it declines', async () => {
  const [donor, near, far] = [await makeUser('donor'), await makeNgo(1), await makeNgo(6)];
  const d = await give(donor);
  assert.equal(d.status, 'matched');
  const [offer] = await offersOf(near);
  assert.ok(offer);
  assert.equal((await offersOf(far)).length, 0);
  assert.equal(offer.donation.address, undefined, 'address stays private until accepted');
  await near.post(`/offers/${offer.id}/decline`).expect(200);
  assert.equal((await offersOf(far)).length, 1);
  assert.equal((await offersOf(near)).length, 0);
});

test('offer timer: an unanswered offer expires and moves on', async () => {
  const [donor, near, far] = [await makeUser('donor'), await makeNgo(1), await makeNgo(6)];
  await give(donor);
  const [offer] = await offersOf(near);
  await Offer.updateOne({ _id: offer.id }, { expiresAt: new Date(Date.now() - 1) });
  await near.post(`/offers/${offer.id}/accept`).expect(409);
  await runSweep();
  assert.equal((await Offer.findById(offer.id)).status, 'expired');
  assert.equal((await offersOf(far)).length, 1);
});

test('unverified, full, veg-only and out-of-radius NGOs are skipped', async () => {
  const donor = await makeUser('donor');
  await makeNgo(1, {}, { verificationStatus: 'pending' });
  await makeNgo(1, { dailyCapacity: 10 });
  await makeNgo(1, { acceptsNonVeg: false });
  await makeNgo(8, { serviceRadiusKm: 5 });
  const d = await give(donor, { foodType: 'nonveg' });
  assert.equal(d.status, 'posted');
  assert.equal(await Notification.countDocuments({ user: donor.id, type: 'no_ngo_yet' }), 1);
});

test('capacity is reserved on accept and freed on cancel', async () => {
  const [donor, ngo] = [await makeUser('donor'), await makeNgo(1, { dailyCapacity: 50 })];
  const first = await give(donor);
  await ngo.post(`/offers/${(await offersOf(ngo))[0].id}/accept`).expect(200);
  assert.equal((await give(donor)).status, 'posted', 'no room for 30 more');
  await donor.post(`/donations/${first.id}/cancel`, {}).expect(200);
  assert.equal((await User.findById(ngo.id)).ngo.reservedMeals, 0);
  await runSweep();
  assert.equal((await offersOf(ngo)).length, 1);
});

test('volunteer flow: nearest available, one active task at a time', async () => {
  const [donor, ngo] = [await makeUser('donor'), await makeNgo(2)];
  const [near, off, far] = [await makeVolunteer(1), await makeVolunteer(0.5, { isAvailable: false }), await makeVolunteer(5)];
  const d1 = await give(donor);
  await ngo.post(`/offers/${(await offersOf(ngo))[0].id}/accept`).expect(200);
  assert.equal((await offersOf(off)).length, 0);
  const [o] = await offersOf(near);
  await near.post(`/offers/${o.id}/accept`).expect(200);
  assert.equal(await status(d1.id), 'volunteer_assigned');
  await give(donor);
  await ngo.post(`/offers/${(await offersOf(ngo))[0].id}/accept`).expect(200);
  assert.equal((await offersOf(near)).length, 0, 'busy volunteer is not asked');
  assert.equal((await offersOf(far)).length, 1);
});

test('two people cannot accept the same offer, and others cannot use it', async () => {
  const [donor, ngo, other] = [await makeUser('donor'), await makeNgo(1), await makeNgo(6)];
  await give(donor);
  const [o] = await offersOf(ngo);
  await other.post(`/offers/${o.id}/accept`).expect(409);
  const results = await Promise.all([ngo.post(`/offers/${o.id}/accept`), ngo.post(`/offers/${o.id}/accept`)]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
});

test('releasing a pickup costs trust and finds someone else', async () => {
  const [donor, ngo, a, b] = [await makeUser('donor'), await makeNgo(1), await makeVolunteer(1), await makeVolunteer(3)];
  const d = await give(donor);
  await ngo.post(`/offers/${(await offersOf(ngo))[0].id}/accept`);
  await a.post(`/offers/${(await offersOf(a))[0].id}/accept`);
  const { body } = await a.get('/tasks/active').expect(200);
  await a.post(`/tasks/${body.donation.taskId}/release`).expect(200);
  assert.equal(await status(d.id), 'accepted');
  assert.equal((await User.findById(a.id)).trustScore, 66);
  assert.equal(await TrustEvent.countDocuments({ user: a.id, reason: 'task_released' }), 1);
  assert.equal((await offersOf(b)).length, 1);
});

test('expired food closes the donation and frees the volunteer', async () => {
  const [donor, ngo, v] = [await makeUser('donor'), await makeNgo(1), await makeVolunteer(1)];
  const d = await give(donor);
  await ngo.post(`/offers/${(await offersOf(ngo))[0].id}/accept`);
  await v.post(`/offers/${(await offersOf(v))[0].id}/accept`);
  await Donation.updateOne({ _id: d.id }, { expiresAt: new Date(Date.now() - 1) });
  await runSweep();
  assert.equal(await status(d.id), 'expired');
  assert.equal((await User.findById(v.id)).volunteer.activeTask, null);
  assert.equal(await Notification.countDocuments({ type: 'donation_expired' }), 3);
});

test('no NGO nearby: food goes to a community fridge when allowed', async () => {
  const [donor, v] = [await makeUser('donor'), await makeVolunteer(1)];
  await Fridge.create({ name: 'Gate 2 fridge', location: north(1) });
  const d = await give(donor, { allowFridge: true });
  assert.equal(d.status, 'accepted');
  assert.equal(d.fridge, 'Gate 2 fridge');
  assert.equal((await offersOf(v)).length, 1);
});

test('donation access: strangers are refused, offered NGOs see a rounded place', async () => {
  const [donor, ngo, stranger] = [await makeUser('donor'), await makeNgo(1), await makeUser('donor')];
  const d = await give(donor);
  await stranger.get(`/donations/${d.id}`).expect(403);
  await stranger.get(`/donations/${d.id}/timeline`).expect(403);
  await stranger.get(`/donations/${d.id}/route`).expect(403);
  await stranger.post(`/donations/${d.id}/cancel`, {}).expect(403);
  const seen = (await ngo.get(`/donations/${d.id}`).expect(200)).body.donation;
  assert.equal(seen.exact, false);
  assert.equal(seen.address, undefined);
  assert.equal(seen.donor.phone, undefined);
});

test('donation validation: times, photos and place', async () => {
  const donor = await makeUser('donor');
  const bad = async (x) => Object.keys((await donor.post('/donations', food(x)).expect(400)).body.error.fields);
  assert.ok((await bad({ safeUntil: inHours(-1) })).includes('safeUntil'));
  assert.ok((await bad({ pickupUntil: inHours(-1) })).includes('pickupUntil'));
  assert.ok((await bad({ photos: ['https://evil.example/x.png'] })).includes('photos.0'));
  assert.ok((await bad({ location: { lng: 28.6, lat: 77.2 } })).includes('location.lng'));
  await (await makeNgo(1)).post('/donations', food()).expect(403);
});

test('uploads check the real file type', async () => {
  const donor = await makeUser('donor');
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(20)]);
  const ok = await donor.post('/uploads/image').attach('file', png, 'a.png').expect(201);
  await donor.post('/donations', food({ photos: [ok.body.url] })).expect(201);
  await donor.post('/uploads/image').attach('file', Buffer.from('<script>alert(1)</script>'), 'a.png').expect(400);
  await donor.post('/uploads/document').attach('file', png, 'a.png').expect(403);
});
