import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { api, startDb, stopDb } from './helpers.js';

const { parseEnv } = await import('../src/config/env.js');
const { buildOriginCheck } = await import('../src/config/cors.js');
const { isHostedUri } = await import('../src/config/db.js');
const { stripOperators } = await import('../src/middleware/sanitize.js');

before(startDb);
after(stopDb);

test('health reports database state', async () => {
  const res = await api().get('/api/health').expect(200);
  assert.equal(res.body.status, 'ok');
  assert.equal(res.body.db, 'connected');
});

test('public stats start at real zeros', async () => {
  const res = await api().get('/api/public/stats').expect(200);
  assert.equal(res.body.today.meals, 0);
  assert.equal(res.body.activeRescues, 0);
});

test('CORS: allowed origin gets credentials, blocked origin gets 403 JSON', async () => {
  const ok = await api().get('/api/public/stats').set('Origin', 'https://shareplate-v2.vercel.app').expect(200);
  assert.equal(ok.headers['access-control-allow-origin'], 'https://shareplate-v2.vercel.app');
  assert.equal(ok.headers['access-control-allow-credentials'], 'true');
  const bad = await api().get('/api/public/stats').set('Origin', 'https://evil.example').expect(403);
  assert.equal(bad.body.error.code, 'CORS_BLOCKED');
  await api().options('/api/public/stats').set('Origin', 'https://evil.example').set('Access-Control-Request-Method', 'POST').expect(403);
});

test('CORS: preview URLs need both project and scope', () => {
  const check = buildOriginCheck({ CLIENT_URL: 'https://a.com/', VERCEL_PROJECT: 'plate', VERCEL_SCOPE: 'me' });
  assert.equal(check('https://a.com'), true);
  assert.equal(check('https://plate-git-main-me.vercel.app'), true);
  assert.equal(check('https://plate-evil.vercel.app'), false);
  assert.equal(check('https://plate-x-me.vercel.app.evil.com'), false);
});

test('env validation names the missing variable', () => {
  const base = { CLIENT_URL: 'x', JWT_SECRET: 'a'.repeat(32) };
  assert.throws(() => parseEnv(base), /MONGO_URI/);
  assert.throws(() => parseEnv({ ...base, MONGO_URI: 'mongodb://x', NODE_ENV: 'production' }), /BREVO_API_KEY/);
});

test('on Render the API always runs in production and accepts the website', () => {
  const copied = { NODE_ENV: 'development', CLIENT_URL: 'http://localhost:5173, https://my.domain', JWT_SECRET: 'a'.repeat(32), MONGO_URI: 'mongodb://x', BREVO_API_KEY: 'k', CLOUDINARY_CLOUD_NAME: 'c', CLOUDINARY_API_KEY: 'k', CLOUDINARY_API_SECRET: 's' };
  const env = parseEnv({ ...copied, RENDER: 'true' });
  assert.equal(env.isProd, true);
  const check = buildOriginCheck(env);
  assert.deepEqual(['https://s-p-v2.vercel.app', 'https://my.domain', 'http://localhost:5173'].map(check), [true, true, false]);
  assert.equal(parseEnv(copied).isProd, false);
});

test('hosted database URIs are recognised', () => {
  assert.equal(isHostedUri('mongodb+srv://u:p@c.mongodb.net/x'), true);
  assert.equal(isHostedUri('mongodb://u:p@shard-0.mongodb.net:27017/x'), true);
  assert.equal(isHostedUri('mongodb://127.0.0.1:27017/x'), false);
});

test('operator keys are stripped at any depth', () => {
  assert.deepEqual(stripOperators({ a: { $gt: 1, b: [{ $ne: 2, c: 3 }] }, 'x.y': 1 }), { a: { b: [{ c: 3 }] } });
});

test('demo data only goes to local databases or an allowed hosted demo', async () => {
  const { assertSeedAllowed } = await import('../scripts/seedDemo.js');
  const host = (name) => `mongodb+srv://u:p@c.mongodb.net/${name}?retryWrites=true`;
  assert.doesNotThrow(() => assertSeedAllowed('mongodb://127.0.0.1:27017/shareplate'));
  assert.doesNotThrow(() => assertSeedAllowed(host('shareplate_demo'), 'true'));
  assert.throws(() => assertSeedAllowed(host('shareplate_demo')), /ALLOW_DEMO_SEED/);
  assert.throws(() => assertSeedAllowed(host('shareplate_demo'), '1'), /ALLOW_DEMO_SEED/);
  for (const name of ['shareplate_v2', 'test', '']) assert.throws(() => assertSeedAllowed(host(name), 'true'), /must contain "demo"/);
  // "demo" anywhere else in the address does not count.
  assert.throws(() => assertSeedAllowed('mongodb+srv://demo:demo@demo.mongodb.net/shareplate_v2?appName=demo', 'true'), /must contain "demo"/);
});
