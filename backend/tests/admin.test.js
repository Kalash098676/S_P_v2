import { after, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { food, makeNgo, makeUser, makeVolunteer, resetDb, startDb, stopDb } from './helpers.js';

const { AuditLog, Complaint, Donation, Offer, User, Verification } = await import('../src/models/index.js');
const { csvCell } = await import('../src/utils/csv.js');
const { saveSettings } = await import('../src/modules/admin/settings.js');
const { SETTING_DEFAULTS } = await import('../src/models/index.js');

before(startDb);
after(stopDb);
beforeEach(async () => { await resetDb(); await saveSettings(SETTING_DEFAULTS); });

const pdf = Buffer.from('%PDF-1.7 test document body');
const upload = async (u) => (await u.post('/uploads/document').attach('file', pdf, 'a.pdf').expect(201)).body.ticket;
const submit = async (u, extra = {}) => u.post('/verification', { documents: [{ label: 'identity', ticket: await upload(u) }], ...extra });
const accept = async (u) => u.post(`/offers/${(await u.get('/offers')).body.offers[0].id}/accept`).expect(200);

async function pendingVolunteer() {
  const [admin, u] = [await makeUser('admin'), await makeUser('volunteer', { verificationStatus: 'none' })];
  await submit(u).then((r) => assert.equal(r.status, 201));
  const { body } = await admin.get('/admin/verifications').expect(200);
  return { admin, u, id: body.items[0].id, actions: body.items[0].actions };
}

test('verification: submit, approve, then the account can work', async () => {
  const { admin, u, id, actions } = await pendingVolunteer();
  assert.deepEqual(actions, ['approve', 'reject']);
  await u.get('/offers').expect(403);
  assert.equal((await submit(u)).status, 409, 'cannot submit twice while pending');
  await admin.post(`/admin/verifications/${id}/approve`, {}).expect(200);
  await u.get('/offers').expect(200);
  const again = await admin.post(`/admin/verifications/${id}/approve`, {}).expect(409);
  assert.equal(again.body.error.code, 'BAD_TRANSITION');
});

test('verification: rejection needs a reason, shows it, and blocks for 24 hours', async () => {
  const { admin, u, id } = await pendingVolunteer();
  await admin.post(`/admin/verifications/${id}/reject`, {}).expect(400);
  await admin.post(`/admin/verifications/${id}/reject`, { reason: 'The photo is blurred' }).expect(200);
  const mine = (await u.get('/verification/me')).body.verification;
  assert.deepEqual([mine.status, mine.reason, mine.canSubmit, mine.why, mine.rejectionsLeft], ['rejected', 'The photo is blurred', false, 'wait', 2]);
  assert.equal((await submit(u)).body.error.code, 'VERIFICATION_WAIT');
  await Verification.updateOne({ _id: id }, { canResubmitAt: new Date(Date.now() - 1) });
  assert.equal((await submit(u)).status, 201);
});

test('verification: three rejections is the limit', async () => {
  const { admin, u, id } = await pendingVolunteer();
  for (let i = 0; i < 3; i += 1) {
    if (i) assert.equal((await submit(u)).status, 201);
    await admin.post(`/admin/verifications/${id}/reject`, { reason: 'Not readable' }).expect(200);
    await Verification.updateOne({ _id: id }, { canResubmitAt: new Date(0) });
  }
  assert.equal((await submit(u)).body.error.code, 'VERIFICATION_LIMIT');
});

test('verification: suspended users cannot resubmit and lose open work', async () => {
  const { admin, u, id } = await pendingVolunteer();
  await admin.post(`/admin/verifications/${id}/approve`, {});
  const [donor, ngo, other] = [await makeUser('donor'), await makeNgo(1), await makeVolunteer(5)];
  await User.updateOne({ _id: u.id }, { location: ngo.user.location, 'volunteer.isAvailable': true });
  const d = (await donor.post('/donations', food())).body.donation;
  await accept(ngo);
  await accept(u);
  await admin.post(`/admin/verifications/${id}/suspend`, { reason: 'Repeated no-shows' }).expect(200);
  assert.equal((await submit(u)).body.error.code, 'VERIFICATION_SUSPENDED');
  assert.equal((await Donation.findById(d.id)).status, 'accepted');
  assert.equal((await User.findById(u.id)).volunteer.activeTask, null);
  assert.equal(await Offer.countDocuments({ recipient: other.id, status: 'pending' }), 1);
  await admin.post(`/admin/verifications/${id}/reinstate`, {}).expect(200);
});

test('verification: NGOs must give a registration number; tickets are personal', async () => {
  const [ngo, other] = [await makeUser('ngo', { verificationStatus: 'none' }), await makeUser('volunteer', { verificationStatus: 'none' })];
  const r = await submit(ngo);
  assert.ok(r.body.error.fields.registrationNo);
  const stolen = await upload(ngo);
  await other.post('/verification', { documents: [{ label: 'identity', ticket: stolen }] }).expect(400);
  assert.equal((await submit(ngo, { registrationNo: 'DL/1/2020' })).status, 201);
});

test('only admins reach admin routes', async () => {
  for (const role of ['donor', 'ngo', 'volunteer']) {
    const u = await makeUser(role);
    for (const p of ['users', 'verifications', 'audit-logs', 'settings', 'complaints', 'reports/users.csv']) await u.get(`/admin/${p}`).expect(403);
  }
});

test('deactivating a user logs them out, is audited, and never hits admins', async () => {
  const [admin, u] = [await makeUser('admin'), await makeUser('donor')];
  await admin.patch(`/admin/users/${u.id}/status`, { isActive: false, reason: 'Spam account' }).expect(200);
  await u.get('/auth/me').expect(401);
  const log = await AuditLog.findOne({ action: 'user.deactivate' });
  assert.equal(log.after.reason, 'Spam account');
  await admin.patch(`/admin/users/${admin.id}/status`, { isActive: false, reason: 'Oops' }).expect(403);
});

test('admin can reassign to a chosen volunteer', async () => {
  const [admin, donor, ngo, a, b] = [await makeUser('admin'), await makeUser('donor'), await makeNgo(1), await makeVolunteer(1), await makeVolunteer(6)];
  const d = (await donor.post('/donations', food())).body.donation;
  await accept(ngo);
  await accept(a);
  await admin.post(`/admin/donations/${d.id}/reassign`, { volunteerId: b.id }).expect(200);
  const fresh = await Donation.findById(d.id);
  assert.equal(String(fresh.volunteer), b.id);
  assert.equal((await User.findById(a.id)).volunteer.activeTask, null);
  assert.equal((await User.findById(a.id)).trustScore, 70, 'no penalty when an admin moves the task');
});

test('complaints: only about your own rescues; upholding lowers trust once', async () => {
  const [admin, donor, ngo, stranger] = [await makeUser('admin'), await makeUser('donor'), await makeNgo(1), await makeUser('donor')];
  const d = (await donor.post('/donations', food())).body.donation;
  await accept(ngo);
  const body = { donationId: d.id, against: 'donor', category: 'wrong_info', description: 'Fewer servings than listed' };
  await stranger.post('/complaints', body).expect(403);
  await ngo.post('/complaints', { ...body, against: 'ngo' }).expect(400);
  await ngo.post('/complaints', body).expect(201);
  const c = await Complaint.findOne();
  await admin.patch(`/admin/complaints/${c._id}`, { status: 'upheld' }).expect(400);
  await admin.patch(`/admin/complaints/${c._id}`, { status: 'upheld', resolution: 'Confirmed by photos' }).expect(200);
  await admin.patch(`/admin/complaints/${c._id}`, { status: 'upheld', resolution: 'Confirmed by photos' }).expect(409);
  assert.equal((await User.findById(donor.id)).trustScore, 60);
  await stranger.get(`/complaints/${c._id}`).expect(404);
});

test('settings change matching at once and are validated', async () => {
  const [admin, donor] = [await makeUser('admin'), await makeUser('donor')];
  await makeNgo(6);
  await admin.patch('/admin/settings', { maxMatchRadiusKm: 0 }).expect(400);
  await admin.patch('/admin/settings', { maxMatchRadiusKm: 3 }).expect(200);
  assert.equal((await donor.post('/donations', food())).body.donation.status, 'posted');
});

test('CSV export is downloadable and safe from formula injection', async () => {
  const admin = await makeUser('admin', { name: 'Boss' });
  await makeUser('donor', { name: '=HYPERLINK("http://evil")' });
  const res = await admin.get('/admin/reports/users.csv').expect(200);
  assert.match(res.headers['content-disposition'], /shareplate-users-.*\.csv/);
  assert.ok(res.text.includes(`"'=HYPERLINK(""http://evil"")"`));
  assert.equal(csvCell(-5), '-5');
  await admin.get('/admin/reports/secrets.csv').expect(400);
});

test('dashboards answer for every role', async () => {
  for (const role of ['donor', 'ngo', 'volunteer', 'admin']) {
    const { body } = await (await makeUser(role)).get('/dashboard').expect(200);
    assert.equal(body.series.length, 30);
    assert.equal(Boolean(body.admin), role === 'admin');
  }
});
