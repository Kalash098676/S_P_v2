import mongoose from 'mongoose';

mongoose.set('strictQuery', true);

export async function connectDb(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
  // Geo and unique indexes must exist before the first query relies on them.
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
}

export const dbState = () => ['disconnected', 'connected', 'connecting', 'disconnecting'][mongoose.connection.readyState] ?? 'unknown';

/** The database name in a MongoDB address, or '' when it has none. */
export const dbNameOf = (uri) => uri.replace(/^mongodb(\+srv)?:\/\//, '').split('?')[0].split('/')[1] ?? '';

export function isHostedUri(uri) {
  if (uri.startsWith('mongodb+srv://')) return true;
  const hosts = uri.replace(/^mongodb:\/\//, '').split('/')[0].split('@').pop().split(',');
  return !hosts.every((h) => /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(h));
}
