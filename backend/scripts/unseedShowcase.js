/** Removes showcase data, and nothing else. The guard here is shared with seedShowcase.js. */
import readline from 'node:readline/promises';
import { pathToFileURL } from 'node:url';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { connectDb, dbNameOf } from '../src/config/db.js';
import { ChatMessage, Complaint, CustodyEvent, DeliveryTask, Donation, Event, Fridge, ImpactRecord, Notification, Offer, Rating, TrustEvent, User, UserBadge, Verification } from '../src/models/index.js';
import { photoId, removeFile } from '../src/services/storage.js';

/** Every collection that can hold demo records. Donations and users go last, so a run that stops halfway can be repeated. */
const MODELS = [Offer, DeliveryTask, CustodyEvent, ImpactRecord, UserBadge, TrustEvent, Rating, Notification, Complaint, Event, ChatMessage, Verification, Fridge, Donation, User];

export const targetOf = (uri) => ({
  name: dbNameOf(uri) || 'test', // what MongoDB uses when the address names none
  host: uri.replace(/^mongodb(\+srv)?:\/\//, '').split('/')[0].split('@').pop(),
});

const askTerminal = async (question) => {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try { return await rl.question(question); } finally { rl.close(); }
};

/** Needs ALLOW_SHOWCASE_SEED=true and the database name typed by hand. Never shows the user or password. */
export async function confirmTarget(uri, { allow = process.env.ALLOW_SHOWCASE_SEED, ask = askTerminal, action }) {
  if (allow !== 'true') throw new Error('Refusing to run: set ALLOW_SHOWCASE_SEED=true first.');
  const { name, host } = targetOf(uri);
  console.log(`\nThis will ${action}\n  Database: ${name}\n  Host:     ${host}\n`);
  if ((await ask('Type the database name to continue: ')).trim() !== name) throw new Error('That is not the database name. Nothing was changed.');
}

export async function countDemo() {
  const counts = await Promise.all(MODELS.map((m) => m.countDocuments({ demo: true })));
  return Object.fromEntries(MODELS.map((m, i) => [m.collection.name, counts[i]]).filter(([, n]) => n));
}

/**
 * When someone logs in as a demo user and uses the site, the app adds
 * notifications, offers and so on. They belong to the demo, so mark them too.
 */
async function markLinked() {
  const [users, donations] = await Promise.all([User.find({ demo: true }).distinct('_id'), Donation.find({ demo: true }).distinct('_id')]);
  const ofUser = { $in: users };
  const ofDonation = { $in: donations };
  const links = [
    [Offer, { donation: ofDonation }], [DeliveryTask, { donation: ofDonation }], [CustodyEvent, { donation: ofDonation }],
    [ImpactRecord, { donation: ofDonation }], [Rating, { donation: ofDonation }],
    [UserBadge, { user: ofUser }], [TrustEvent, { user: ofUser }], [Verification, { user: ofUser }], [ChatMessage, { user: ofUser }],
    [Notification, { $or: [{ user: ofUser }, { link: { $in: donations.map((id) => `/app/donations/${id}`) } }] }],
    [Event, { donor: ofUser }], [Complaint, { raisedBy: ofUser }],
  ];
  for (const [model, link] of links) await model.updateMany({ ...link, demo: { $ne: true } }, { demo: true }, { timestamps: false });
}

/** Files used by demo records, leaving out any that a real record also uses. */
async function demoFiles() {
  const places = [[Donation, 'photos'], [CustodyEvent, 'photo'], [Fridge, 'updates.photo'], [Complaint, 'evidence']];
  const used = async (filter) => new Set((await Promise.all(places.map(([m, path]) => m.distinct(path, filter)))).flat().filter(Boolean));
  const [mine, real] = await Promise.all([used({ demo: true }), used({ demo: { $ne: true } })]);
  const documents = (await Verification.find({ demo: true }).select('documents').lean()).flatMap((v) => v.documents ?? []);
  return [
    ...[...mine].filter((url) => !real.has(url)).map(photoId).filter(Boolean).map((id) => [id]),
    ...documents.filter((d) => d.publicId && d.resourceType !== 'dev').map((d) => [d.publicId, { resourceType: d.resourceType, type: 'authenticated' }]),
  ];
}

/** Deletes every record marked demo: true and returns how many per collection. */
export async function removeDemo() {
  await markLinked();
  const files = await demoFiles();
  const removed = {};
  for (const m of MODELS) {
    const { deletedCount } = await m.deleteMany({ demo: true });
    if (deletedCount) removed[m.collection.name] = deletedCount;
  }
  let deleted = 0;
  for (const file of files) {
    try { if (await removeFile(...file)) deleted += 1; } catch (err) { console.warn(`Could not delete an uploaded file: ${err.message}`); }
  }
  return { removed, files: { found: files.length, deleted } };
}

export const printCounts = (counts) => console.log(Object.entries(counts).map(([k, n]) => `  ${k.padEnd(16)} ${n}`).join('\n') || '  nothing');

async function main() {
  await confirmTarget(env.MONGO_URI, { action: 'delete all DEMO records. Real records are not touched.' });
  await connectDb(env.MONGO_URI);
  const { removed, files } = await removeDemo();
  console.log('\nDeleted:');
  printCounts(removed);
  if (files.found) console.log(`  uploaded files   ${files.deleted} of ${files.found}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { await main(); } catch (err) { console.error(`\n${err.message}`); process.exitCode = 1; }
  await mongoose.disconnect();
}
