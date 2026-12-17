import mongoose from 'mongoose';

mongoose.set('strictQuery', true);

export async function connectDb(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
  // Geo and unique indexes must exist before the first query relies on them.
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
}

export const dbState = () => ['disconnected', 'connected', 'connecting', 'disconnecting'][mongoose.connection.readyState] ?? 'unknown';

export function isHostedUri(uri) {
  if (uri.startsWith('mongodb+srv://')) return true;
  const hosts = uri.replace(/^mongodb:\/\//, '').split('/')[0].split('@').pop().split(',');
  return !hosts.every((h) => /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(h));
}
