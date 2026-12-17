import http from 'node:http';
import { after, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { io as connect } from 'socket.io-client';
import { createAppForSockets, food, makeNgo, makeUser, makeVolunteer, north, resetDb, startDb, stopDb } from './helpers.js';

const { CustodyEvent, DeliveryTask, Fridge, ImpactRecord, TrustEvent, User, UserBadge } = await import('../src/models/index.js');
const { attachSockets } = await import('../src/realtime/server.js');

before(startDb);
after(stopDb);
beforeEach(resetDb);

const photo = 'http://localhost:5000/api/uploads/dev/00000000-0000-4000-8000-000000000000';
const wrong = (c) => (c === '111111' ? '222222' : '111111');

async function accept(u) {
  const { body } = await u.get('/offers').expect(200);
  await u.post(`/offers/${body.offers[0].id}/accept`).expect(200);
}
async function assigned() {
  const [donor, ngo, vol] = [await makeUser('donor'), await makeNgo(2), await makeVolunteer(1)];
  const { body } = await donor.post('/donations', food()).expect(201);
  await accept(ngo);
  await accept(vol);
  return { donor, ngo, vol, id: body.donation.id, url: `/donations/${body.donation.id}` };
}
const codeOf = async (u, url) => (await u.get(`${url}/custody/code`).expect(200)).body.code;

test('full chain: codes, photos, completion, impact, trust and badges', async () => {
  const { donor, ngo, vol, url, id } = await assigned();
  await vol.post(`${url}/custody/pickup`, { code: await codeOf(donor, url), photo }).expect(200);
  await vol.post(`${url}/custody/delivery`, { code: await codeOf(ngo, url), photo, method: 'qr' }).expect(200);
  assert.equal((await User.findById(vol.id)).volunteer.activeTask, null);
  assert.equal(await ImpactRecord.countDocuments(), 0, 'no impact before the NGO confirms');
  const { body } = await ngo.post(`${url}/custody/complete`, {}).expect(200);
  assert.equal(body.donation.status, 'completed');

  const impact = await ImpactRecord.findOne({ donation: id });
  assert.deepEqual([impact.meals, impact.kg, impact.co2eKg], [30, 10, 25]);
  assert.deepEqual((await CustodyEvent.find().sort('at')).map((e) => `${e.step}:${e.method}`), ['pickup:otp', 'delivery:qr', 'completion:confirm']);
  assert.equal((await User.findById(vol.id)).trustScore, 75);
  assert.equal(await UserBadge.countDocuments({ badge: 'first_rescue' }), 3);
  await ngo.post(`${url}/custody/complete`, {}).expect(409);
  assert.equal(await ImpactRecord.countDocuments(), 1);
});

test('the volunteer can never read a code, and codes exist only at their step', async () => {
  const { donor, ngo, vol, url } = await assigned();
  await vol.get(`${url}/custody/code`).expect(403);
  await ngo.get(`${url}/custody/code`).expect(409);
  await (await makeUser('donor')).get(`${url}/custody/code`).expect(403);
  const pickup = await codeOf(donor, url);
  await vol.post(`${url}/custody/pickup`, { code: pickup, photo }).expect(200);
  await donor.get(`${url}/custody/code`).expect(409);
  const delivery = await codeOf(ngo, url);
  if (pickup !== delivery) await vol.post(`${url}/custody/delivery`, { code: pickup, photo }).expect(400);
});

test('photo proof is required and wrong codes lock after 5 tries', async () => {
  const { donor, vol, url } = await assigned();
  const code = await codeOf(donor, url);
  const noPhoto = await vol.post(`${url}/custody/pickup`, { code }).expect(400);
  assert.ok(noPhoto.body.error.fields.photo);
  for (let i = 0; i < 4; i += 1) {
    const r = await vol.post(`${url}/custody/pickup`, { code: wrong(code), photo }).expect(400);
    assert.equal(r.body.error.code, 'CODE_INVALID');
  }
  await vol.post(`${url}/custody/pickup`, { code: wrong(code), photo }).expect(400);
  const locked = await vol.post(`${url}/custody/pickup`, { code, photo }).expect(400);
  assert.equal(locked.body.error.code, 'CODE_LOCKED');
  await DeliveryTask.updateMany({}, { codeLockedUntil: new Date(0) });
  await vol.post(`${url}/custody/pickup`, { code, photo }).expect(200);
});

test('another volunteer cannot act on the task', async () => {
  const { donor, url } = await assigned();
  const other = await makeVolunteer(1);
  await other.post(`${url}/custody/pickup`, { code: await codeOf(donor, url), photo }).expect(403);
});

test('a new volunteer gets a new code', async () => {
  const { donor, vol, url } = await assigned();
  const before1 = await codeOf(donor, url);
  const next = await makeVolunteer(3);
  const { body } = await vol.get('/tasks/active');
  await vol.post(`/tasks/${body.donation.taskId}/release`).expect(200);
  await accept(next);
  assert.notEqual(await codeOf(donor, url), before1);
});

test('fridge delivery needs the volunteer to be there, then completes', async () => {
  const [donor, vol] = [await makeUser('donor'), await makeVolunteer(1)];
  await Fridge.create({ name: 'Gate 2', location: north(1) });
  const { body } = await donor.post('/donations', food({ allowFridge: true })).expect(201);
  const url = `/donations/${body.donation.id}`;
  await accept(vol);
  await vol.post(`${url}/custody/pickup`, { code: await codeOf(donor, url), photo }).expect(200);
  const at = (km) => ({ lng: north(km).coordinates[0], lat: north(km).coordinates[1] });
  const far = await vol.post(`${url}/custody/delivery`, { photo, location: at(3) }).expect(400);
  assert.equal(far.body.error.code, 'TOO_FAR');
  const ok = await vol.post(`${url}/custody/delivery`, { photo, location: at(1) }).expect(200);
  assert.equal(ok.body.donation.status, 'completed');
});

test('ratings: once per person, after completion, and they move trust', async () => {
  const { donor, ngo, vol, url } = await assigned();
  await donor.post(`${url}/ratings`, { to: 'volunteer', stars: 5 }).expect(409);
  await vol.post(`${url}/custody/pickup`, { code: await codeOf(donor, url), photo });
  await vol.post(`${url}/custody/delivery`, { code: await codeOf(ngo, url), photo });
  await ngo.post(`${url}/custody/complete`, {});
  await donor.post(`${url}/ratings`, { to: 'volunteer', stars: 1 }).expect(201);
  await donor.post(`${url}/ratings`, { to: 'volunteer', stars: 5 }).expect(409);
  await donor.post(`${url}/ratings`, { to: 'donor', stars: 5 }).expect(409);
  assert.equal(await TrustEvent.countDocuments({ user: vol.id, reason: 'rating_1' }), 1);
});

test('live route is visible only to this rescue and only while moving', async () => {
  const { donor, ngo, vol, url } = await assigned();
  const { body } = await vol.get('/tasks/active');
  await vol.post(`/tasks/${body.donation.taskId}/location`, { lng: 77.21, lat: 28.62 }).expect(200);
  assert.equal((await donor.get(`${url}/route`)).body.points.length, 1);
  await (await makeNgo(1)).get(`${url}/route`).expect(403);
  await vol.post(`${url}/custody/pickup`, { code: await codeOf(donor, url), photo });
  await vol.post(`${url}/custody/delivery`, { code: await codeOf(ngo, url), photo });
  assert.deepEqual((await donor.get(`${url}/route`)).body, { active: false, points: [] });
});

test('notifications: unread count, read one, read all, private', async () => {
  const { donor, ngo } = await assigned();
  const { body } = await donor.get('/notifications').expect(200);
  assert.ok(body.unread >= 3);
  const r = await donor.patch(`/notifications/${body.notifications[0].id}/read`).expect(200);
  assert.equal(r.body.unread, body.unread - 1);
  const other = (await ngo.get('/notifications')).body.unread;
  await donor.patch('/notifications/read-all').expect(200);
  assert.equal((await donor.get('/notifications/unread-count')).body.unread, 0);
  assert.equal((await ngo.get('/notifications')).body.unread, other);
});

test('sockets: authenticated, private rooms, blocked origins', async () => {
  const server = http.createServer(createAppForSockets());
  const io = attachSockets(server);
  await new Promise((r) => { server.listen(0, r); });
  const url = `http://localhost:${server.address().port}`;
  const open = (opts) => new Promise((resolve, reject) => {
    const s = connect(url, { transports: ['websocket'], reconnection: false, ...opts });
    s.on('connect', () => resolve(s));
    s.on('connect_error', (e) => { s.close(); reject(e); });
  });
  try {
    await assert.rejects(open({}), /UNAUTHORIZED/);
    await assert.rejects(open({ auth: { token: 'nope' } }), /UNAUTHORIZED/);
    const [donor, ngo] = [await makeUser('donor'), await makeNgo(1)];
    await assert.rejects(open({ auth: { token: donor.token }, extraHeaders: { Origin: 'https://evil.example' } }));
    const [a, b] = [await open({ auth: { token: donor.token } }), await open({ auth: { token: ngo.token } })];
    const seen = { a: [], b: [] };
    a.onAny((e) => seen.a.push(e));
    b.onAny((e) => seen.b.push(e));
    await donor.post('/donations', food()).expect(201);
    await new Promise((r) => { setTimeout(r, 200); });
    assert.ok(seen.b.includes('offer:new') && seen.b.includes('notification:new'));
    assert.ok(seen.a.includes('donation:status') && !seen.a.includes('offer:new'));
    a.close();
    b.close();
  } finally {
    await io.close();
  }
});
