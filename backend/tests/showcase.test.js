import { after, afterEach, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { api, food, makeNgo, makeUser, makeVolunteer, north, resetDb, startDb, stopDb } from './helpers.js';

const { env, parseEnv } = await import('../src/config/env.js');
const { buildShowcase, DEMO_DOMAIN, seedShowcase } = await import('../scripts/seedShowcase.js');
const { confirmTarget, countDemo, removeDemo } = await import('../scripts/unseedShowcase.js');
const { runSweep } = await import('../src/jobs/sweeper.js');
const { photoId } = await import('../src/services/storage.js');
const { CustodyEvent, DeliveryTask, Donation, Fridge, ImpactRecord, Notification, Offer, SETTING_DEFAULTS, TrustEvent, User } = await import('../src/models/index.js');
const { istDay } = await import('../src/utils/time.js');
const { ACTIVE } = await import('../src/models/Donation.js');

before(startDb);
after(stopDb);
beforeEach(resetDb);
afterEach(() => { env.INCLUDE_DEMO_DATA = true; });

/** Every record that is not demo data, exactly as stored. */
async function realRecords() {
  const all = {};
  for (const m of Object.values(mongoose.models)) all[m.modelName] = await m.collection.find({ demo: { $ne: true } }).sort({ _id: 1 }).toArray();
  return JSON.stringify(all);
}
async function addRealRescue() {
  const [donor, ngo, vol] = [await makeUser('donor', { name: 'Real Kitchen', donorType: 'restaurant' }), await makeNgo(1), await makeVolunteer(2)];
  const { body } = await donor.post('/donations', food()).expect(201);
  await ImpactRecord.create({ donation: body.donation.id, donor: donor.id, ngo: ngo.id, volunteer: vol.id, city: 'Delhi', meals: 30, kg: 10, co2eKg: 25, waterL: 10_000, certificateId: 'SP-AAAAAAAAAAAA' });
  await Fridge.create({ name: 'Real fridge', location: north(3), status: 'stocked' });
  return { donor, ngo, vol };
}
const stats = async () => (await api().get('/api/public/stats').expect(200)).body;

test('the scripts refuse without ALLOW_SHOWCASE_SEED or the typed database name, and hide the password', async (t) => {
  const uri = 'mongodb+srv://someone:s3cret@cluster.example.net/shareplate_v2?retryWrites=true';
  const asked = [];
  const ask = (answer) => async (q) => { asked.push(q); return answer; };
  const log = t.mock.method(console, 'log', () => {});
  for (const allow of [undefined, '', '1', 'false']) await assert.rejects(confirmTarget(uri, { allow, ask: ask('shareplate_v2'), action: 'x' }), /ALLOW_SHOWCASE_SEED/);
  assert.equal(asked.length, 0);
  await assert.rejects(confirmTarget(uri, { allow: 'true', ask: ask('yes'), action: 'x' }), /Nothing was changed/);
  await confirmTarget(uri, { allow: 'true', ask: ask(' shareplate_v2 '), action: 'x' });
  const shown = JSON.stringify(log.mock.calls.map((c) => c.arguments));
  assert.match(shown, /shareplate_v2/);
  assert.match(shown, /cluster\.example\.net/);
  assert.doesNotMatch(shown, /s3cret|someone/);
});

test('seeding, resetting and unseeding never change a real record', async (t) => {
  t.mock.method(console, 'log', () => {});
  await addRealRescue();
  const before = await realRecords();
  assert.ok(await seedShowcase());
  assert.equal(await realRecords(), before);
  assert.equal(await seedShowcase(), null, 'a second run adds nothing');
  const first = await countDemo();
  assert.ok(await seedShowcase({ reset: true }));
  assert.deepEqual(await countDemo(), first);
  assert.equal(await realRecords(), before);
  const { removed } = await removeDemo();
  assert.deepEqual(removed, first);
  assert.deepEqual(await countDemo(), {});
  assert.equal(await realRecords(), before);
});

test('showcase records agree with each other and with the public pages', async () => {
  const password = await seedShowcase();
  const donations = await Donation.find().lean();
  const impacts = await ImpactRecord.find().lean();
  assert.equal(donations.length, 120);
  const completed = donations.filter((d) => d.status === 'completed');
  assert.deepEqual([completed.length, impacts.length], [100, 100]);
  for (const d of donations) {
    assert.equal(d.statusHistory.at(-1).status, d.status);
    for (const [i, h] of d.statusHistory.entries()) assert.ok(h.at <= new Date() && (!i || h.at >= d.statusHistory[i - 1].at), `${d.status} history in order`);
  }
  for (const r of impacts) assert.equal(r.co2eKg, Math.round(r.kg * 25) / 10);
  assert.equal(await CustodyEvent.countDocuments({ step: 'completion' }), 100);
  assert.equal(await DeliveryTask.countDocuments({ status: 'picked_up' }), 3);
  assert.equal(await User.countDocuments({ 'volunteer.activeTask': { $ne: null } }), 3);
  for (const u of await User.find().lean()) {
    const last = await TrustEvent.findOne({ user: u._id }).sort({ createdAt: -1, _id: -1 }).lean();
    if (last) assert.equal(last.scoreAfter, u.trustScore);
    assert.ok(u.email.endsWith(`@${DEMO_DOMAIN}`) && !u.phone);
  }

  const s = await stats();
  assert.equal(s.total.meals, impacts.reduce((n, r) => n + r.meals, 0));
  assert.deepEqual([s.activeRescues, s.ngos, s.volunteers], [6, 8, 15]);
  // On the 1st of a month the board has only just started again.
  if (!istDay().endsWith('-01')) for (const role of ['donor', 'ngo', 'volunteer']) assert.ok((await api().get(`/api/public/leaderboard?role=${role}`)).body.rows.length >= 3);
  assert.equal(await User.countDocuments({ role: 'admin' }), 0, 'the showcase never adds an admin');
  for (const role of ['donor', 'ngo', 'volunteer']) {
    const r = await api().post('/api/auth/login').send({ email: `${role}@${DEMO_DOMAIN}`, password }).expect(200);
    await api().get('/api/dashboard').set('Authorization', `Bearer ${r.body.token}`).expect(200);
  }
  assert.equal((await api().post('/api/auth/login').send({ email: `donor2@${DEMO_DOMAIN}`, password })).status, 401);

  // Days later the open ones have ended, and four rescues are still active.
  await runSweep(new Date(Date.now() + 5 * 86_400_000));
  assert.equal(await Donation.countDocuments({ status: { $in: ACTIVE } }), 4);
});

test('the plan works at any moment and never reaches into the future', () => {
  for (const t of ['2027-01-01T00:05', '2027-01-01T23:55', '2027-01-02T03:00', '2027-02-28T12:00', '2027-03-31T21:30']) {
    const now = new Date(`${t}:00+05:30`);
    const data = buildShowcase({ now, settings: SETTING_DEFAULTS, loginHash: 'a', otherHash: 'b' });
    assert.equal(data.impacts.length, 100);
    for (const list of Object.values(data)) for (const d of list) for (const key of ['createdAt', 'updatedAt', 'at', 'awardedAt']) assert.ok(!d[key] || d[key] <= now, `${t} ${key}`);
  }
});

test('real food is never offered to demo people, and demo food never to real ones', async () => {
  await seedShowcase();
  const real = await makeUser('donor');
  const { body } = await real.post('/donations', food({ allowFridge: true })).expect(201);
  assert.equal(body.donation.status, 'posted');
  assert.equal(await Offer.countDocuments({ donation: body.donation.id }), 0);
  assert.equal((await Donation.findById(body.donation.id)).fridge, undefined);

  const ngo = await makeNgo(0.1);
  const demoUser = await User.findOne({ email: `donor@${DEMO_DOMAIN}` });
  const { signToken } = await import('../src/modules/auth/session.js');
  const made = await api().post('/api/donations').set('Authorization', `Bearer ${signToken(demoUser)}`).send(food()).expect(201);
  const offer = await Offer.findOne({ donation: made.body.donation.id });
  assert.ok((await User.findById(offer.recipient)).demo);
  assert.equal(await Offer.countDocuments({ recipient: ngo.id }), 0);

  // What demo people did on the site goes as well; the real donation stays.
  assert.ok(await Notification.countDocuments({ user: offer.recipient }));
  await removeDemo();
  assert.deepEqual([await Donation.countDocuments(), await Offer.countDocuments(), await User.countDocuments()], [1, 0, 2]);
  assert.equal(await Notification.countDocuments({ user: offer.recipient }), 0);
});

test('INCLUDE_DEMO_DATA=false leaves demo data out of every public number', async () => {
  const { donor, ngo } = await addRealRescue();
  await seedShowcase();
  const demoCertificate = (await ImpactRecord.findOne({ demo: true })).certificateId;
  assert.ok((await stats()).total.meals > 30);
  await api().get(`/api/public/certificates/${demoCertificate}`).expect(200);

  env.INCLUDE_DEMO_DATA = false;
  const s = await stats();
  assert.deepEqual([s.total.meals, s.today.meals, s.activeRescues, s.ngos, s.volunteers], [30, 30, 1, 1, 1]);
  assert.equal((await api().get('/api/public/live-points')).body.points.length, 1);
  const map = (await api().get('/api/public/map')).body;
  assert.deepEqual([map.donations.length, map.ngos.length, map.fridges.length], [1, 1, 1]);
  assert.deepEqual((await api().get('/api/public/leaderboard?role=donor')).body.rows.map((r) => r.name), ['Real Kitchen']);
  await api().get(`/api/public/certificates/${demoCertificate}`).expect(404);
  const heat = (await ngo.get('/insights/heatmap?days=90')).body;
  assert.equal(heat.cells.reduce((n, c) => n + c.demand, 0), 200);
  assert.equal((await donor.get('/fridges')).body.fridges.length, 1);

  const base = { CLIENT_URL: 'http://x', MONGO_URI: 'mongodb://x/y', JWT_SECRET: 'x'.repeat(32) };
  assert.deepEqual([undefined, 'true', 'false', 'FALSE '].map((INCLUDE_DEMO_DATA) => parseEnv({ ...base, INCLUDE_DEMO_DATA }).INCLUDE_DEMO_DATA), [true, true, false, false]);
});

test('only our own photo addresses can be turned into a file to delete', () => {
  assert.equal(photoId('https://res.cloudinary.com/other/image/upload/v1/shareplate/photos/a.webp'), null);
  assert.equal(photoId('https://example.com/a.png'), null);
});

test('visitors can open the demo donor, NGO and volunteer, but never an admin, and cannot change them', async () => {
  assert.deepEqual((await api().get('/api/auth/demo').expect(200)).body, { roles: [] });
  await api().post('/api/auth/demo').send({ role: 'donor' }).expect(404);
  await seedShowcase();
  assert.deepEqual((await api().get('/api/auth/demo').expect(200)).body, { roles: ['donor', 'ngo', 'volunteer'] });
  for (const role of ['donor', 'ngo', 'volunteer']) {
    const { body } = await api().post('/api/auth/demo').send({ role }).expect(200);
    assert.equal(body.user.role, role);
    const as = (r) => r.set('Authorization', `Bearer ${body.token}`);
    await as(api().get('/api/dashboard')).expect(200);
    await as(api().get('/api/admin/users')).expect(403);
    await as(api().patch('/api/users/me')).send({ language: 'hi' }).expect(200);
    const refused = await as(api().patch('/api/users/me')).send({ name: 'Rude words' }).expect(403);
    assert.equal(refused.body.error.code, 'DEMO_ACCOUNT');
    await as(api().patch('/api/users/me/location')).send({ lng: 77.2, lat: 28.6 }).expect(403);
    await as(api().post('/api/auth/change-password')).send({ currentPassword: 'x', password: 'newpass123' }).expect(403);
  }
  // Even a marked admin with the matching address stays closed.
  await User.create({ demo: true, role: 'admin', name: 'Old', email: 'admin@demo.shareplate.invalid', passwordHash: 'x', emailVerified: true });
  await api().post('/api/auth/demo').send({ role: 'admin' }).expect(400);
  // A real account is never opened, whatever its role.
  await User.updateOne({ email: 'donor@demo.shareplate.invalid' }, { $unset: { demo: 1 } });
  await api().post('/api/auth/demo').send({ role: 'donor' }).expect(404);
});
