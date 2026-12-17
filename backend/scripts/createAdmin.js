import readline from 'node:readline';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { connectDb } from '../src/config/db.js';
import { User } from '../src/models/index.js';
import { hashPassword } from '../src/modules/auth/routes.js';

const fail = (m) => { console.error(`\n${m}\nNo account was created. Run the command again.`); process.exit(1); };

/** Asks in the terminal. A secret answer is shown as stars. */
function ask(question, secret = false) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (secret) rl._writeToOutput = (text) => process.stdout.write(text.startsWith(question) ? question + '*'.repeat(rl.line.length) : /[\r\n]/.test(text) ? text : '*'.repeat(text.length));
    rl.on('SIGINT', () => process.exit(130));
    rl.question(question, (answer) => { rl.close(); resolve(answer); });
  });
}

const email = (process.env.ADMIN_EMAIL || await ask('Admin email: ')).trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD || await ask('Choose a password (12 or more characters): ', true);

if (!/^\S+@\S+\.\S+$/.test(email)) fail('That is not a valid email address.');
if (password.length < 12) fail('The password needs at least 12 characters.');
if (Buffer.byteLength(password) > 72) fail('The password is too long (72 bytes at most).');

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
console.log(`\nAdmin ${existing ? 'password reset' : 'created'}: ${email}`);
await mongoose.disconnect();
process.exit(0); // the prompt can keep the terminal open
