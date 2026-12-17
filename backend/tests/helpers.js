import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';

// Fixed values so tests never touch the real .env or any hosted service.
Object.assign(process.env, {
  NODE_ENV: 'test',
  CLIENT_URL: 'http://localhost:5173, https://shareplate-v2.vercel.app/',
  VERCEL_PROJECT: 'shareplate-v2',
  VERCEL_SCOPE: 'team',
  MONGO_URI: 'mongodb://127.0.0.1:27017/test',
  JWT_SECRET: 'test-secret-test-secret-test-secret-123',
  BREVO_API_KEY: '',
  RESEND_API_KEY: '',
  GEMINI_API_KEY: '',
  CLOUDINARY_API_SECRET: '',
});

const { createApp } = await import('../src/app.js');
const { connectDb } = await import('../src/config/db.js');

const app = createApp();
export const createAppForSockets = createApp;
export const api = () => request(app);

let mem;
export async function startDb() {
  mem = await MongoMemoryServer.create({ instance: { launchTimeout: 60_000 } });
  await connectDb(mem.getUri('test'));
}
export async function stopDb() {
  await mongoose.disconnect();
  await mem?.stop();
}
export async function resetDb() {
  await Promise.all(Object.values(mongoose.models).map((m) => m.deleteMany({})));
}

const { User } = await import('../src/models/index.js');
const { signToken } = await import('../src/modules/auth/session.js');
let n = 0;

/** Creates a ready-to-use account and returns it with an authorised client. */
export async function makeUser(role, extra = {}) {
  n += 1;
  const user = await User.create({
    name: `${role} ${n}`, email: `${role}${n}@test.in`, passwordHash: 'x', role, emailVerified: true,
    verificationStatus: ['ngo', 'volunteer'].includes(role) ? 'approved' : 'none',
    ...(role === 'donor' && { donorType: 'individual' }),
    ...extra,
  });
  const token = signToken(user);
  const call = (method) => (path, body) => {
    const r = request(app)[method](`/api${path}`).set('Authorization', `Bearer ${token}`);
    return body === undefined ? r : r.send(body);
  };
  return { user, id: String(user._id), token, get: call('get'), post: call('post'), patch: call('patch'), delete: call('delete') };
}

export const DELHI = { lng: 77.209, lat: 28.6139 };
/** A point roughly `km` north of central Delhi. */
export const north = (km) => ({ type: 'Point', coordinates: [DELHI.lng, DELHI.lat + km / 111.2] });
export const inHours = (h) => new Date(Date.now() + h * 3_600_000);
export const food = (extra = {}) => ({
  title: 'Dal chawal', quantityKg: 10, servings: 30, foodType: 'veg', address: '12 Test Road, Delhi', location: DELHI,
  pickupFrom: new Date(), pickupUntil: inHours(5), safeUntil: inHours(6), allowFridge: false, ...extra,
});
export const makeNgo = (km, ngo = {}, extra = {}) => makeUser('ngo', { location: north(km), ngo: { orgName: `NGO ${km}km`, dailyCapacity: 200, ...ngo }, ...extra });
export const makeVolunteer = (km, volunteer = {}, extra = {}) => makeUser('volunteer', { location: north(km), volunteer: { isAvailable: true, vehicle: 'motorbike', ...volunteer }, ...extra });
