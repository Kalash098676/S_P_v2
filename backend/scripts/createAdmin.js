/**
 * Creates or updates the one admin account, and removes admin rights from any other.
 * Reads ADMIN_EMAIL and ADMIN_PASSWORD (from backend/.env or the environment) and asks for what is missing.
 */
import readline from 'node:readline';
import { pathToFileURL } from 'node:url';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { connectDb } from '../src/config/db.js';
import { User } from '../src/models/index.js';
import { hashPassword } from '../src/modules/auth/routes.js';
import { targetOf } from './unseedShowcase.js';

/** Asks in the terminal. A secret answer is shown as stars. */
function askTerminal(question, secret = false) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (secret) rl._writeToOutput = (text) => process.stdout.write(text.startsWith(question) ? question + '*'.repeat(rl.line.length) : /[\r\n]/.test(text) ? text : '*'.repeat(text.length));
    rl.on('SIGINT', () => process.exit(130));
    rl.question(question, (answer) => { rl.close(); resolve(answer); });
  });
}

/**
 * Leaves exactly one admin: this email. Other admins become ordinary donors
 * (demo ones are deleted), but only after "yes". Any other answer changes nothing.
 */
export async function setOnlyAdmin({ email: raw, password, ask = askTerminal }) {
  const email = raw.trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('That is not a valid email address.');
  if (password.length < 12) throw new Error('The password needs at least 12 characters.');
  if (Buffer.byteLength(password) > 72) throw new Error('The password is too long (72 bytes at most).');
  const existing = await User.findOne({ email });
  if (existing && existing.role !== 'admin') throw new Error(`${email} already belongs to a ${existing.role} account. Use a different email.`);

  const others = await User.find({ role: 'admin', email: { $ne: email } }).select('email demo').lean();
  if (others.length) {
    console.log(`\nSharePlate keeps exactly one admin. These accounts will lose admin access:\n${others.map((u) => `  ${u.email}  (${u.demo ? 'demo account, will be deleted' : 'becomes a donor account'})`).join('\n')}\n`);
    if ((await ask('Type yes to continue: ')).trim().toLowerCase() !== 'yes') throw new Error('Stopped. Nothing was changed.');
  }
  await User.updateOne(
    { email },
    {
      $set: { role: 'admin', passwordHash: await hashPassword(password), emailVerified: true, isActive: true },
      $setOnInsert: { name: 'SharePlate Admin' },
      $inc: { tokenVersion: 1 },
    },
    { upsert: true, setDefaultsOnInsert: true },
  );
  const ids = (demo) => ({ $in: others.filter((u) => Boolean(u.demo) === demo).map((u) => u._id) });
  // A higher tokenVersion signs them out everywhere at once.
  await User.updateMany({ _id: ids(false), role: 'admin' }, { $set: { role: 'donor', donorType: 'individual', verificationStatus: 'none' }, $inc: { tokenVersion: 1 } });
  await User.deleteMany({ _id: ids(true), role: 'admin', demo: true });
  return { email, created: !existing, others: others.length };
}

async function main() {
  const { name, host } = targetOf(env.MONGO_URI);
  console.log(`\nDatabase: ${name}\nHost:     ${host}\n`);
  const email = process.env.ADMIN_EMAIL || await askTerminal('Admin email: ');
  const password = process.env.ADMIN_PASSWORD || await askTerminal('Choose a password (12 or more characters): ', true);
  await connectDb(env.MONGO_URI);
  const r = await setOnlyAdmin({ email, password });
  console.log(`\nAdmin ${r.created ? 'created' : 'updated, with the password you set'}: ${r.email}${r.others ? `\nOther admins removed: ${r.others}` : ''}\nThis is now the only admin account.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let code = 0;
  try { await main(); } catch (err) { console.error(`\n${err.message}`); code = 1; }
  await mongoose.disconnect();
  process.exit(code); // the prompt can keep the terminal open
}
