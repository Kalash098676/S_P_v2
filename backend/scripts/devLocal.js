/**
 * Runs the API on a throwaway local MongoDB with demo data.
 * Nothing here can reach the hosted database: MONGO_URI is replaced before
 * the app loads. Data disappears when the process stops.
 */
import fs from 'node:fs';
import { MongoMemoryServer } from 'mongodb-memory-server';

const mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 60_000 } });
process.env.MONGO_URI = mongo.getUri('shareplate_local');
process.env.BREVO_API_KEY = '';
process.env.RESEND_API_KEY = '';
process.env.CLOUDINARY_API_SECRET = ''; // photos stay in memory
console.log('Local throwaway database started. Emails are printed here instead of sent.');

const seed = new URL('./seedDemo.js', import.meta.url);
if (fs.existsSync(seed)) await (await import(seed)).seedDemo?.();
await import('../src/server.js');
