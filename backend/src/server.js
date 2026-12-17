import http from 'node:http';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { connectDb } from './config/db.js';
import { createApp } from './app.js';
import { startSweeper } from './jobs/sweeper.js';
import { attachSockets } from './realtime/server.js';

const server = http.createServer(createApp());
const io = attachSockets(server);

try {
  await connectDb(env.MONGO_URI);
  console.log('MongoDB connected');
} catch (err) {
  console.error(`Cannot connect to MongoDB: ${err.message}\nCheck MONGO_URI and, on Atlas, the Network Access list.`);
  process.exit(1);
}

server.listen(env.PORT, () => console.log(`SharePlate API listening on port ${env.PORT}`));
const stopSweeper = startSweeper();

const shutdown = () => {
  stopSweeper();
  io.close();
  server.close(() => mongoose.disconnect().finally(() => process.exit(0)));
  setTimeout(() => process.exit(0), 8000).unref();
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
