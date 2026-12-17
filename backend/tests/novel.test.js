import { after, afterEach, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { api, DELHI, food, inHours, makeNgo, makeUser, makeVolunteer, north, resetDb, startDb, stopDb } from './helpers.js';

const { setGeminiClient, askGemini } = await import('../src/services/gemini.js');
const { nextIstTime, parseSpeech } = await import('../src/modules/ai/parse.js');
const { forecastFor } = await import('../src/modules/insights/forecast.js');
const { runSweep } = await import('../src/jobs/sweeper.js');
const { Donation, Event, Fridge, ImpactRecord, Notification } = await import('../src/models/index.js');

before(startDb);
after(stopDb);
beforeEach(resetDb);
afterEach(() => setGeminiClient(null));

const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(20)]);
const fake = (fn) => { const calls = []; setGeminiClient({ models: { generateContent: async (r) => { calls.push(r); return { text: await fn(r, calls.length) }; } } }); return calls; };
const ist = (t) => new Date(`2026-05-04T${t}:00+05:30`);

test('speech parser: the Hinglish, Hindi and English examples', () => {
  const a = parseSpeech('aaj 30 log ka khana bacha hai, dal chawal, 9 baje tak', ist('18:00'));
  assert.deepEqual([a.servings, a.title, a.foodType, a.pickupTime], [30, 'Dal chawal', 'veg', '21:00']);
  const b = parseSpeech('आज ३० लोगों का खाना बचा है, दाल चावल और रोटी, रात 9 बजे तक', ist('18:00'));
  assert.deepEqual([b.servings, b.title, b.pickupTime, b.allergens], [30, 'Dal chawal, Roti', '21:00', ['gluten']]);
  const c = parseSpeech('12 kg chicken biryani for 40 people until 10:30 pm', ist('18:00'));
  assert.deepEqual([c.servings, c.quantityKg, c.foodType, c.pickupTime], [40, 12, 'nonveg', '22:30']);
  assert.equal(parseSpeech('kal subah 8 baje', ist('18:00')).pickupTime, '08:00');
  assert.equal(parseSpeech('hello').servings, undefined);
});

test('a clock time means the next one in India', () => {
  assert.equal(nextIstTime('21:00', ist('18:00')).toISOString(), ist('21:00').toISOString());
  assert.equal(nextIstTime('08:00', ist('18:00')) > ist('18:00'), true);
});

test('AI off: voice uses the parser, photo says unavailable, chat still answers', async () => {
  const donor = await makeUser('donor');
  const v = await donor.post('/ai/parse-voice', { text: 'aaj 30 log ka khana bacha hai, dal chawal, 9 baje tak' }).expect(200);
  assert.equal(v.body.source, 'fallback');
  assert.equal(v.body.estimate.servings, 30);
  assert.ok(new Date(v.body.estimate.pickupUntil) > new Date());
  const p = await donor.post('/ai/analyze-photo').attach('file', png, 'a.png').expect(200);
  assert.deepEqual(p.body, { available: false, reason: 'unavailable' });
  const c = await donor.post('/ai/chat', { message: 'How long is cooked food safe?' }).expect(200);
  assert.equal(c.body.source, 'fallback');
  assert.match(c.body.reply, /4 hours/);
  assert.match((await donor.post('/ai/chat', { message: 'कोड क्या है', language: 'hi' })).body.reply, /कोड/);
});

test('AI: one retry on the fallback model, then gives up quietly', async () => {
  let calls = fake((_r, n) => { if (n === 1) throw new Error('overloaded'); return 'ok'; });
  assert.equal(await askGemini({ contents: 'x' }), 'ok');
  assert.equal(calls.length, 2);
  assert.notEqual(calls[0].model, calls[1].model);
  calls = fake(() => { throw new Error('down'); });
  assert.equal(await askGemini({ contents: 'x' }), null);
  assert.equal(calls.length, 2);
  calls = fake(() => new Promise(() => {}));
  assert.equal(await askGemini({ contents: 'x', timeoutMs: 30 }), null);
  calls = fake(() => { throw Object.assign(new Error('bad key'), { status: 403 }); });
  assert.equal(await askGemini({ contents: 'x' }), null);
  assert.equal(calls.length, 1);
});

test('AI output is checked: bad values are clamped or dropped', async () => {
  const donor = await makeUser('donor');
  fake(() => JSON.stringify({ isFood: true, title: 'Thali', items: [{ name: 'Roti' }, { nope: 1 }], servings: 999999, foodType: 'alien', allergens: ['gluten', 'magic'], safeHours: 900, confidence: 3 }));
  const { body } = await donor.post('/ai/analyze-photo').attach('file', png, 'a.png').expect(200);
  assert.equal(body.estimate.servings, 5000);
  assert.equal(body.estimate.foodType, undefined);
  assert.deepEqual(body.estimate.allergens, ['gluten']);
  assert.equal(body.estimate.safeHours, 48);
  fake(() => JSON.stringify({ isFood: false, title: 'A cat', items: [] }));
  assert.equal((await donor.post('/ai/analyze-photo').attach('file', png, 'a.png')).body.reason, 'not_food');
});

test('AI chat never receives personal details', async () => {
  const donor = await makeUser('donor', { name: 'Secret Name', phone: '9876543210', address: 'Hidden Lane' });
  await donor.post('/donations', food({ address: 'Hidden Lane 5' }));
  const calls = fake(() => 'Sure.');
  await donor.post('/ai/chat', { message: 'What is my status?' }).expect(200);
  const sent = JSON.stringify(calls[0]);
  assert.ok(sent.includes('Dal chawal'));
  for (const s of ['Secret Name', '9876543210', 'Hidden Lane', donor.user.email, donor.id]) assert.equal(sent.includes(s), false, s);
});

test('the AI estimate and the final values are stored separately', async () => {
  const donor = await makeUser('donor');
  const { body } = await donor.post('/donations', food({ servings: 25, source: 'photo', aiEstimate: { servings: 40, title: 'Thali', source: 'photo' } })).expect(201);
  const d = await Donation.findById(body.donation.id);
  assert.deepEqual([d.servings, d.aiEstimate.servings], [25, 40]);
});

test('public map hides identity and rounds places', async () => {
  const donor = await makeUser('donor', { name: 'Private Person', phone: '9876543210' });
  const ngo = await makeNgo(1);
  await donor.post('/donations', food({ location: { lng: 77.20913, lat: 28.61397 }, address: '7 Secret Street' }));
  const { body } = await api().get('/api/public/map').expect(200);
  const raw = JSON.stringify(body);
  for (const s of ['Private Person', 'Secret Street', '9876543210', '77.20913', donor.id, ngo.user.email]) assert.equal(raw.includes(s), false, s);
  assert.deepEqual([body.donations[0].lng, body.donations[0].lat], [77.21, 28.615]);
});

test('certificates: public check shortens private names; leaderboard is monthly', async () => {
  const [donor, vol] = [await makeUser('donor', { name: 'Asha Rao' }), await makeVolunteer(1)];
  const base = { donor: donor.id, volunteer: vol.id, meals: 30, kg: 12, co2eKg: 30, waterL: 12000 };
  await ImpactRecord.create({ ...base, donation: donor.id, certificateId: 'SP-AAAAAAAAAAAA' });
  await ImpactRecord.create({ ...base, donation: vol.id, certificateId: 'SP-BBBBBBBBBBBB', meals: 999 });
  await ImpactRecord.collection.updateOne({ certificateId: 'SP-BBBBBBBBBBBB' }, { $set: { createdAt: new Date('2020-01-01') } });
  const { body } = await api().get('/api/public/certificates/sp-aaaaaaaaaaaa').expect(200);
  assert.equal(body.certificate.donor, 'Asha R.');
  await api().get('/api/public/certificates/SP-000000000000').expect(404);
  assert.equal((await api().get('/api/public/leaderboard?role=donor')).body.rows[0].meals, 30);
  assert.equal((await donor.get('/impact/certificates/SP-AAAAAAAAAAAA').expect(200)).body.certificate.name, 'Asha Rao');
  await (await makeUser('donor')).get('/impact/certificates/SP-AAAAAAAAAAAA').expect(404);
});

test('forecast: weekday pattern, and silence when there is too little data', () => {
  const now = new Date();
  const day = 86_400_000;
  const history = Array.from({ length: 28 }, (_, i) => ({ createdAt: new Date(now - (i + 1) * day), servings: (i + 2) % 7 === 0 ? 80 : 20 }));
  const tomorrow = new Date(now.getTime() + day);
  const f = forecastFor(history, tomorrow);
  assert.ok(f.meals > 40, `busy weekday, got ${f.meals}`);
  assert.equal(f.chance > 90, true);
  assert.equal(forecastFor(history.slice(0, 3), tomorrow), null);
});

test('events: nearby people are alerted once, 2 hours before the end', async () => {
  const [donor, ngo, vol, far] = [await makeUser('donor'), await makeNgo(2), await makeVolunteer(3), await makeNgo(60)];
  const body = { name: 'Mehra wedding', type: 'wedding', guests: 200, startsAt: inHours(-2), endsAt: inHours(5), address: 'Lotus Lawns', location: DELHI };
  const id = (await donor.post('/events', body).expect(201)).body.event.id;
  await runSweep();
  assert.equal(await Notification.countDocuments({ type: 'event_soon' }), 0);
  await Event.updateOne({ _id: id }, { endsAt: inHours(1.9) });
  await runSweep();
  await runSweep();
  const told = (await Notification.find({ type: 'event_soon' })).map((n) => String(n.user)).sort();
  assert.deepEqual(told, [ngo.id, vol.id].sort());
  assert.equal(told.includes(far.id), false);
  await donor.post('/donations', food({ eventId: id, source: 'event' })).expect(201);
  assert.equal((await Event.findById(id)).status, 'donated');
  await donor.post('/donations', food({ eventId: id })).expect(404);
  await donor.post('/events', { ...body, endsAt: inHours(-3) }).expect(400);
});

test('fridges: verified volunteers update with a photo; admins manage', async () => {
  const [vol, donor, admin] = [await makeVolunteer(1), await makeUser('donor'), await makeUser('admin')];
  const { body } = await admin.post('/admin/fridges', { name: 'Gate 2', address: 'Metro gate', location: DELHI }).expect(201);
  const photo = 'http://localhost:5000/api/uploads/dev/00000000-0000-4000-8000-000000000000';
  await vol.post(`/fridges/${body.fridge.id}/updates`, { status: 'stocked' }).expect(400);
  await donor.post(`/fridges/${body.fridge.id}/updates`, { status: 'stocked', photo }).expect(403);
  await vol.post(`/fridges/${body.fridge.id}/updates`, { status: 'stocked', photo }).expect(201);
  assert.equal((await Fridge.findById(body.fridge.id)).status, 'stocked');
  assert.equal((await donor.get('/fridges')).body.fridges[0].status, 'stocked');
});

test('heatmap compares supply and demand, for NGOs and admins only', async () => {
  const [donor, ngo] = [await makeUser('donor'), await makeNgo(0)];
  await donor.post('/donations', food({ servings: 60 }));
  await donor.get('/insights/heatmap').expect(403);
  const { body } = await ngo.get('/insights/heatmap?days=30').expect(200);
  assert.deepEqual([body.cells[0].demand, body.cells[0].supply], [200, 2]);
  assert.equal(body.hours.length, 24);
});

test('trust page explains the score', async () => {
  const u = await makeUser('donor');
  const { body } = await u.get('/users/me/trust').expect(200);
  assert.equal(body.score, 70);
  assert.ok(body.rules.delivery_completed > 0);
});
