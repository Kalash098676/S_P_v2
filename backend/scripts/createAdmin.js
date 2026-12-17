import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { connectDb } from '../src/config/db.js';
import { User } from '../src/models/index.js';
import { hashPassword } from '../src/modules/auth/routes.js';

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD ?? '';
const fail = (m) => { console.error(m); process.exit(1); };

if (!/^\S+@\S+\.\S+$/.test(email ?? '')) fail('Set ADMIN_EMAIL to a valid email address.');
if (password.length < 12) fail('Set ADMIN_PASSWORD to at least 12 characters.');
if (Buffer.byteLength(password) > 72) fail('ADMIN_PASSWORD must be 72 bytes or shorter.');

await connectDb(env.MONGO_URI);
const existing = await User.findOne({ email });
if (existing && existing.role !== 'admin') fail(`${email} already belongs to a ${existing.role} account. Use a different email.`);
await User.updateOne(
  { email },
  {
    $set: { role: 'admin', passwordHash: await hashPassword(password), emailVerified: true, isActive: true },
    $setOnInsert: { name: 'SharePlate Admin' },
    $inc: { tokenVersion: 1 },
  },
  { upsert: true, setDefaultsOnInsert: true },
);
console.log(`Admin ${existing ? 'password reset' : 'created'}: ${email}`);
await mongoose.disconnect();
