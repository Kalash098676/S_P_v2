import { after, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { api, makeUser, resetDb, startDb, stopDb } from './helpers.js';

const { testOutbox } = await import('../src/modules/auth/otp.js');
const { OtpToken, User } = await import('../src/models/index.js');

before(startDb);
after(stopDb);
beforeEach(async () => { await resetDb(); testOutbox.clear(); });

const form = { name: 'Asha Rao', email: 'Asha@Test.in', password: 'khana1234', role: 'donor', donorType: 'restaurant' };
const post = (p, b) => api().post(`/api/auth${p}`).send(b);
const codeFor = (purpose = 'verify_email') => testOutbox.get(`${purpose}:asha@test.in`);
const wrong = (code) => (code === '000000' ? '000001' : '000000');
async function signUp() {
  await post('/register', form).expect(201);
  return post('/verify-otp', { email: form.email, code: codeFor() }).expect(200);
}

test('register, verify, then use the httpOnly cookie', async () => {
  const res = await signUp();
  const cookie = res.headers['set-cookie'][0];
  assert.match(cookie, /HttpOnly/);
  assert.equal(res.body.user.email, 'asha@test.in');
  assert.equal(JSON.stringify(res.body).includes('passwordHash'), false);
  await api().get('/api/auth/me').set('Cookie', cookie.split(';')[0]).expect(200);
  await api().get('/api/auth/me').set('Authorization', `Bearer ${res.body.token}`).expect(200);
  await api().get('/api/auth/me').expect(401);
});

test('admin cannot be created through sign-up', async () => {
  const res = await post('/register', { ...form, role: 'admin' }).expect(400);
  assert.ok(res.body.error.fields.role);
});

test('validation errors name the field', async () => {
  const res = await post('/register', { ...form, email: 'nope', password: 'short' }).expect(400);
  assert.deepEqual(Object.keys(res.body.error.fields).sort(), ['email', 'password']);
});

test('unverified users cannot log in', async () => {
  await post('/register', form);
  const res = await post('/login', { email: form.email, password: form.password }).expect(403);
  assert.equal(res.body.error.code, 'EMAIL_NOT_VERIFIED');
});

test('OTP locks after 5 wrong attempts, even with the right code', async () => {
  await post('/register', form);
  const code = codeFor();
  for (let i = 0; i < 5; i += 1) await post('/verify-otp', { email: form.email, code: wrong(code) }).expect(400);
  const res = await post('/verify-otp', { email: form.email, code }).expect(400);
  assert.equal(res.body.error.code, 'OTP_EXPIRED');
});

test('expired OTP is refused and a used OTP cannot be replayed', async () => {
  await post('/register', form);
  await OtpToken.updateMany({}, { expiresAt: new Date(Date.now() - 1) });
  await post('/verify-otp', { email: form.email, code: codeFor() }).expect(400);
  await OtpToken.updateMany({}, { lastSentAt: new Date(0) });
  await post('/resend-otp', { email: form.email }).expect(200);
  await post('/verify-otp', { email: form.email, code: codeFor() }).expect(200);
  await post('/verify-otp', { email: form.email, code: codeFor() }).expect(400);
});

test('resend has a 60 second cooldown', async () => {
  await post('/register', form);
  const res = await post('/resend-otp', { email: form.email }).expect(429);
  assert.ok(res.body.error.retryAfter > 50);
});

test('password reset works, revokes old tokens, and does not reveal accounts', async () => {
  const { body } = await signUp();
  const unknown = await post('/forgot-password', { email: 'nobody@test.in' }).expect(200);
  const known = await post('/forgot-password', { email: form.email }).expect(200);
  assert.deepEqual(unknown.body, known.body);
  await post('/reset-password', { email: form.email, code: codeFor('reset_password'), password: 'naya12345' }).expect(200);
  await api().get('/api/auth/me').set('Authorization', `Bearer ${body.token}`).expect(401);
  await post('/login', { email: form.email, password: form.password }).expect(401);
  await post('/login', { email: form.email, password: 'naya12345' }).expect(200);
});

test('change password needs the current one and rotates the token', async () => {
  const { body } = await signUp();
  const change = (b) => api().post('/api/auth/change-password').set('Authorization', `Bearer ${body.token}`).send(b);
  await change({ currentPassword: 'wrong', password: 'naya12345' }).expect(400);
  const res = await change({ currentPassword: form.password, password: 'naya12345' }).expect(200);
  await api().get('/api/auth/me').set('Authorization', `Bearer ${body.token}`).expect(401);
  await api().get('/api/auth/me').set('Authorization', `Bearer ${res.body.token}`).expect(200);
});

test('logout everywhere revokes every token', async () => {
  const u = await makeUser('donor');
  await u.post('/auth/logout', { everywhere: true }).expect(200);
  await u.get('/auth/me').expect(401);
});

test('operator injection in login is refused', async () => {
  await signUp();
  await post('/login', { email: { $gt: '' }, password: { $gt: '' } }).expect(400);
});

test('profile updates cannot change role or verification', async () => {
  const u = await makeUser('volunteer', { verificationStatus: 'none' });
  await u.patch('/users/me', { name: 'New Name', role: 'admin', verificationStatus: 'approved' }).expect(200);
  const fresh = await User.findById(u.id);
  assert.deepEqual([fresh.name, fresh.role, fresh.verificationStatus], ['New Name', 'volunteer', 'none']);
  await u.patch('/users/me/availability', { isAvailable: true }).expect(403);
  await u.patch('/users/me/ngo-profile', { dailyCapacity: 5 }).expect(403);
});
