import { after, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { api, food, makeNgo, makeUser, makeVolunteer, resetDb, startDb, stopDb } from './helpers.js';

const { AuditLog, DeliveryTask, Donation, ImpactRecord, User, UserBadge, Verification } = await import('../src/models/index.js');
const { leaderboard, monthReport, monthWindows, percent, positionOf, publicStats } = await import('../src/modules/impact/board.js');
const { setOnlyAdmin } = await import('../scripts/createAdmin.js');

before(startDb);
after(stopDb);
beforeEach(resetDb);

const at = (s) => new Date(`${s}:00+05:30`);
const NOW = at('2026-12-17T12:00');
let n = 0;
/** A finished rescue. Written straight to the database so its date can be chosen. */
async function done(people, meals, when, { city = 'Delhi', foodType = 'veg', pickupMin = 20 } = {}) {
  n += 1;
  const completed = at(when);
  const posted = new Date(completed - 3_600_000);
  const point = { type: 'Point', coordinates: [77.2, 28.6] };
  const [d] = await Donation.insertMany([{ donor: people.donor ?? people.volunteer ?? people.ngo, title: 'Dal', quantityKg: meals / 3, servings: meals, foodType, pickupFrom: posted, pickupUntil: completed, safeUntil: completed, expiresAt: completed, address: '12 Secret Lane', city, location: point, status: 'completed', statusHistory: [{ status: 'posted', at: posted }, { status: 'completed', at: completed }], createdAt: posted, updatedAt: completed }], { timestamps: false });
  await ImpactRecord.insertMany([{ donation: d._id, ...people, city, meals, kg: meals / 3, co2eKg: meals, waterL: meals * 10, certificateId: `SP-${String(n).padStart(12, '0')}`, createdAt: completed, updatedAt: completed }], { timestamps: false });
  await DeliveryTask.create({ donation: d._id, volunteer: people.volunteer ?? people.donor, nonce: 'x', status: 'delivered', pickedUpAt: new Date(posted.getTime() + pickupMin * 60_000) });
  return d;
}
const donor = (name, extra) => makeUser('donor', { name, city: 'Delhi', ...extra });

test('leaderboard: period, city, rank change since last week, badges and the next reset', async () => {
  const [a, b, c] = [await donor('Asha Rao'), await donor('Bina Shah'), await donor('Cyrus Mody')];
  await done({ donor: a.id }, 50, '2026-12-05T12:00');
  await done({ donor: b.id }, 40, '2026-12-06T12:00');
  await done({ donor: b.id }, 30, '2026-12-15T12:00', { city: 'Pune' });
  await done({ donor: c.id }, 10, '2026-12-16T12:00');
  await done({ donor: c.id }, 500, '2026-11-10T12:00');
  await UserBadge.create([{ user: b.id, badge: 'meals_100' }, { user: b.id, badge: 'first_rescue' }]);

  const month = await leaderboard({ role: 'donor', period: 'month' }, NOW);
  assert.deepEqual(month.rows.map((r) => [r.rank, r.name, r.meals, r.rescues, r.change, r.isNew]), [[1, 'Bina S.', 70, 2, 1, false], [2, 'Asha R.', 50, 1, -1, false], [3, 'Cyrus M.', 10, 1, null, true]]);
  assert.deepEqual(month.rows[0].badges, ['first_rescue', 'meals_100']);
  assert.equal(month.month, '2026-12');
  assert.equal(+month.resetsAt, +at('2027-01-01T00:00'));
  assert.equal(+month.updatedAt, +at('2026-12-16T12:00'));
  assert.deepEqual(month.topCities.map((x) => [x.city, x.meals]), [['Delhi', 100], ['Pune', 30]]);
  assert.deepEqual(month.cities, ['Delhi', 'Pune']);

  const last = await leaderboard({ role: 'donor', period: 'last' }, NOW);
  assert.deepEqual([last.month, last.rows.map((r) => [r.name, r.meals, r.change, r.isNew])], ['2026-11', [['Cyrus M.', 500, null, false]]]);
  assert.deepEqual((await leaderboard({ role: 'donor', period: 'all' }, NOW)).rows.map((r) => r.meals), [510, 70, 50]);
  assert.deepEqual((await leaderboard({ role: 'donor', period: 'month', city: 'Pune' }, NOW)).rows.map((r) => [r.name, r.meals]), [['Bina S.', 30]]);
  assert.equal((await leaderboard({ role: 'donor', period: 'month' }, at('2026-12-06T13:00'))).rows[0].change, null, 'nothing to compare with in the first week');

  // Someone who was switched off leaves the board without leaving a gap.
  await User.updateOne({ _id: b.id }, { isActive: false });
  assert.deepEqual((await leaderboard({ role: 'donor', period: 'month' }, NOW)).rows.map((r) => r.rank), [1, 2]);
});

test('leaderboard: the public answer holds no ids, emails, phones or addresses', async () => {
  const a = await donor('Asha Rao', { phone: '9876543210' });
  const d = new Date(Date.now() - 60_000);
  const local = new Date(d.getTime() + 5.5 * 3_600_000).toISOString().slice(0, 16);
  await done({ donor: a.id }, 50, local);
  for (const path of ['leaderboard?period=all', 'report', 'stats']) {
    const { text } = await api().get(`/api/public/${path}`).expect(200);
    assert.doesNotMatch(text, /@|9876543210|Secret Lane|Asha Rao/);
    assert.ok(!text.includes(a.id));
  }
  await api().get('/api/public/leaderboard?period=year').expect(400);
  await api().get(`/api/public/leaderboard?city=${'x'.repeat(61)}`).expect(400);
  assert.deepEqual((await api().get('/api/public/leaderboard?city=.*').expect(200)).body.rows, [], 'the city is text, not a pattern');
});

test('position: rank, meals and the gap to the next rank', async () => {
  const [a, b, c, admin] = [await donor('Asha Rao'), await donor('Bina Shah'), await donor('Cyrus Mody'), await makeUser('admin')];
  await done({ donor: a.id }, 50, '2026-12-05T12:00');
  await done({ donor: b.id }, 30, '2026-12-06T12:00');
  const pos = (u) => positionOf(u.user, { period: 'month' }, NOW);
  assert.deepEqual(await pos(a), { role: 'donor', rank: 1, people: 2, meals: 50, rescues: 1, toNext: null });
  assert.deepEqual(await pos(b), { role: 'donor', rank: 2, people: 2, meals: 30, rescues: 1, toNext: 21 });
  assert.deepEqual(await pos(c), { role: 'donor', rank: null, people: 2, meals: 0, rescues: 0, toNext: 31 });
  assert.ok((await a.get('/impact/position?period=all').expect(200)).body.position);
  await api().get('/api/impact/position').expect(401);
  await admin.get('/impact/position').expect(403);
});

test('trends compare the same days of both months', async () => {
  const w = monthWindows('2026-12', NOW);
  assert.deepEqual([+w.before.$gte, +w.before.$lt], [+at('2026-11-01T00:00'), +at('2026-11-17T12:00')]);
  assert.equal(+monthWindows('2026-03', at('2026-03-31T10:00')).before.$lt, +at('2026-03-01T00:00'), 'a short month ends where the next begins');
  assert.deepEqual([percent(112, 100), percent(50, 100), percent(5, 0)], [12, -50, null]);
  const a = await donor('Asha Rao');
  await done({ donor: a.id }, 100, '2026-11-10T12:00');
  await done({ donor: a.id }, 900, '2026-11-25T12:00'); // after the 17th, so not compared
  await done({ donor: a.id }, 112, '2026-12-10T12:00');
  const s = await publicStats(NOW);
  assert.deepEqual([s.total.meals, s.change.meals, s.change.ngos], [1112, 12, null]);
});

test('monthly report adds up and handles empty and wrong months', async () => {
  const [a, v] = [await donor('Asha Rao'), await makeVolunteer(1)];
  await done({ donor: a.id, volunteer: v.id }, 30, '2026-11-10T21:30', { foodType: 'veg', pickupMin: 25 });
  await done({ donor: a.id, volunteer: v.id }, 20, '2026-11-10T21:40', { foodType: 'nonveg', city: 'Pune', pickupMin: 12 });
  await done({ donor: a.id }, 15, '2026-11-12T10:00', { foodType: 'egg', city: 'Pune' });
  await done({ donor: a.id }, 99, '2026-12-01T00:05');
  const r = await monthReport('2026-11', NOW);
  assert.deepEqual([r.totals.meals, r.totals.rescues, r.totals.donors, r.totals.volunteers, r.running], [65, 3, 1, 1, false]);
  assert.deepEqual([r.daily.length, r.daily[9], r.daily[29].day], [30, { day: '2026-11-10', meals: 50 }, '2026-11-30']);
  assert.deepEqual(r.foodTypes, [{ type: 'veg', meals: 30, rescues: 1 }, { type: 'egg', meals: 15, rescues: 1 }, { type: 'nonveg', meals: 20, rescues: 1 }]);
  assert.deepEqual(r.cities, [{ city: 'Pune', meals: 35, rescues: 2 }, { city: 'Delhi', meals: 30, rescues: 1 }]);
  assert.deepEqual(r.highlights, { fastestPickup: { minutes: 12, city: 'Pune' }, busiestHour: { hour: 20, rescues: 2 }, topCity: { city: 'Pune', meals: 35, rescues: 2 } });
  assert.deepEqual(r.months, ['2026-12', '2026-11']);
  const now = await monthReport('2026-12', NOW);
  assert.deepEqual([now.running, now.daily.length, now.totals.meals], [true, 17, 99]);
  const empty = await monthReport('2026-01', NOW);
  assert.deepEqual([empty.totals.meals, empty.highlights.fastestPickup, empty.change.meals], [0, null, null]);
  for (const m of ['2026-13', '2026', 'x', '2099-01']) await api().get(`/api/public/report?month=${m}`).expect(400);
  await api().get('/api/public/report').expect(200);
});

test('changing a role: audited, signs the person out, asks for new documents, and never makes an admin', async () => {
  const [admin, v] = [await makeUser('admin'), await makeVolunteer(1)];
  await Verification.create({ user: v.id, status: 'approved', rejectionCount: 2 });
  const change = (u, role, reason = 'Asked by phone') => admin.patch(`/admin/users/${u.id}/role`, { role, reason });
  await change(v, 'admin').expect(400);
  await change(v, 'ngo', '').expect(400);
  await change(v, 'volunteer').expect(409);
  await change(admin, 'donor').expect(403);
  await v.patch(`/admin/users/${v.id}/role`, { role: 'donor', reason: 'me' }).expect(403);
  const { body } = await change(v, 'ngo').expect(200);
  assert.deepEqual([body.user.role, body.user.verificationStatus], ['ngo', 'rejected']);
  await v.get('/auth/me').expect(401);
  assert.equal((await Verification.findOne({ user: v.id })).rejectionCount, 0);
  const log = await AuditLog.findOne({ action: 'user.role' });
  assert.deepEqual([log.before.role, log.after.role, log.after.reason], ['volunteer', 'ngo', 'Asked by phone']);
  await change(v, 'donor').expect(200);
  const now = await User.findById(v.id);
  assert.deepEqual([now.ngo.orgName, now.donorType, now.verificationStatus], [undefined, 'individual', 'none']);
});

test('a role cannot change during a rescue, or to escape a suspension', async () => {
  const [admin, d, ngo, s] = [await makeUser('admin'), await makeUser('donor'), await makeNgo(1), await makeVolunteer(1, {}, { verificationStatus: 'suspended' })];
  await d.post('/donations', food()).expect(201);
  await ngo.post(`/offers/${(await ngo.get('/offers')).body.offers[0].id}/accept`).expect(200);
  for (const u of [d, ngo]) assert.equal((await admin.patch(`/admin/users/${u.id}/role`, { role: 'volunteer', reason: 'Please' })).body.error.code, 'ROLE_BUSY');
  await admin.patch(`/admin/users/${s.id}/role`, { role: 'donor', reason: 'Please' }).expect(409);
});

test('admin preview shows every role without signing in as anyone', async () => {
  const [admin, d] = [await makeUser('admin'), await makeUser('donor')];
  await makeNgo(1, { dailyCapacity: 150 });
  await d.post('/donations', food()).expect(201);
  for (const role of ['donor', 'ngo', 'volunteer']) {
    const { body } = await admin.get(`/admin/preview/${role}`).expect(200);
    assert.equal(body.preview.series.length, 30);
    assert.equal(body.token, undefined);
  }
  assert.equal((await admin.get('/admin/preview/ngo')).body.preview.capacity.daily, 150);
  assert.equal((await admin.get('/admin/preview/donor')).body.preview.recent.at(-1).status, 'posted');
  assert.equal(await AuditLog.countDocuments({ action: 'preview.view' }), 5);
  await admin.get('/admin/preview/admin').expect(400);
  await d.get('/admin/preview/donor').expect(403);
});

test('user profile: history in one place, and opening it is logged', async () => {
  const [admin, d] = [await makeUser('admin'), await makeUser('donor')];
  await done({ donor: d.id }, 30, '2026-12-01T12:00');
  await admin.patch(`/admin/users/${d.id}/status`, { isActive: false, reason: 'Spam account' });
  const { body } = await admin.get(`/admin/users/${d.id}`).expect(200);
  assert.deepEqual([body.totals.meals, body.rescues.length, body.log[0].action, body.log[0].reason], [30, 1, 'user.deactivate', 'Spam account']);
  assert.equal(await AuditLog.countDocuments({ action: 'user.view' }), 1);
  const list = (await admin.get('/admin/users?role=donor&verification=none')).body;
  assert.deepEqual([list.total, list.counts], [1, { admin: 1, donor: 1 }]);
});

test('create:admin leaves exactly one admin, and only after "yes"', async (t) => {
  const log = t.mock.method(console, 'log', () => {});
  const [old, demo, d] = [await makeUser('admin'), await makeUser('admin', { demo: true }), await makeUser('donor')];
  const me = { email: ' Boss@Test.in ', password: 'a long enough one' };
  await assert.rejects(setOnlyAdmin({ ...me, ask: async () => 'no' }), /Nothing was changed/);
  assert.equal(await User.countDocuments({ role: 'admin' }), 2);
  await assert.rejects(setOnlyAdmin({ ...me, password: 'short', ask: async () => 'yes' }), /12 characters/);
  await assert.rejects(setOnlyAdmin({ ...me, email: d.user.email, ask: async () => 'yes' }), /donor account/);

  assert.deepEqual(await setOnlyAdmin({ ...me, ask: async () => ' Yes ' }), { email: 'boss@test.in', created: true, others: 2 });
  assert.deepEqual(await User.find({ role: 'admin' }).distinct('email'), ['boss@test.in']);
  assert.equal((await User.findById(old.id)).role, 'donor');
  assert.equal(await User.findById(demo.id), null);
  await old.get('/auth/me').expect(401);
  await api().post('/api/auth/login').send({ email: 'boss@test.in', password: me.password }).expect(200);

  // Running it again resets the password and has nothing to ask.
  await setOnlyAdmin({ ...me, password: 'another long one', ask: () => assert.fail('should not ask') });
  await api().post('/api/auth/login').send({ email: 'boss@test.in', password: 'another long one' }).expect(200);
  assert.doesNotMatch(JSON.stringify(log.mock.calls.map((c) => c.arguments)), /long/);
});
