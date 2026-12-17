import crypto from 'node:crypto';
import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env.js';
import { badRequest } from '../utils/errors.js';

const live = Boolean(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET) && !env.isTest;
if (live) cloudinary.config({ cloud_name: env.CLOUDINARY_CLOUD_NAME, api_key: env.CLOUDINARY_API_KEY, api_secret: env.CLOUDINARY_API_SECRET, secure: true });

/** Identifies a file by its first bytes; the browser's claim is not trusted. */
export function sniff(buf) {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  if (buf.toString('latin1', 0, 5) === '%PDF-') return 'pdf';
  return null;
}
export const MIME = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', pdf: 'application/pdf' };

// Without Cloudinary keys (local work, tests) files stay in memory.
const memory = new Map();
export const devFile = (id) => memory.get(id);
function keep(buffer, format) {
  const id = crypto.randomUUID();
  if (memory.size > 200) memory.delete(memory.keys().next().value);
  memory.set(id, { buffer, type: MIME[format] });
  return id;
}

const upload = (buffer, options) => new Promise((resolve, reject) => {
  cloudinary.uploader.upload_stream({ timeout: 40_000, ...options }, (err, r) => (err ? reject(new Error(`Cloudinary: ${err.message}`)) : resolve(r))).end(buffer);
});

export async function saveImage(buffer) {
  const format = sniff(buffer);
  if (!format || format === 'pdf') throw badRequest('Please upload a JPG, PNG or WebP photo', 'BAD_FILE_TYPE');
  if (!live) return { url: `http://localhost:${env.PORT}/api/uploads/dev/${keep(buffer, format)}` };
  // Re-encoding on upload also removes GPS data stored inside the photo.
  const r = await upload(buffer, { folder: 'shareplate/photos', resource_type: 'image', transformation: [{ width: 1600, height: 1600, crop: 'limit', quality: 'auto:good' }], format: 'webp' });
  return { url: r.secure_url };
}

export const isOwnImage = (url) => (live
  ? url.startsWith(`https://res.cloudinary.com/${env.CLOUDINARY_CLOUD_NAME}/image/upload/`)
  : new RegExp(`^http://localhost:${env.PORT}/api/uploads/dev/[0-9a-f-]{36}$`).test(url) || (!env.isProd && url.startsWith('/demo/')));

/** Identity documents are stored as "authenticated": no public URL works. */
export async function saveDocument(buffer) {
  const format = sniff(buffer);
  if (!format) throw badRequest('Please upload a PDF, JPG, PNG or WebP file', 'BAD_FILE_TYPE');
  if (!live) return { publicId: keep(buffer, format), format, resourceType: 'dev' };
  const r = await upload(buffer, { folder: 'shareplate/documents', resource_type: 'image', type: 'authenticated' });
  return { publicId: r.public_id, format: r.format, resourceType: 'image' };
}

/** The Cloudinary id of one of our own photos, or null for any other address. */
export const photoId = (url) => (isOwnImage(url) && url.match(/\/image\/upload\/(?:v\d+\/)?(shareplate\/photos\/[\w-]+)\.\w+$/)?.[1]) || null;

/** Deletes one stored file. False when storage is not set up here or the file is already gone. */
export async function removeFile(publicId, { resourceType = 'image', type = 'upload' } = {}) {
  if (!live) return false;
  const r = await cloudinary.uploader.destroy(publicId, { resource_type: resourceType, type, invalidate: true });
  return r.result === 'ok';
}

/** Short-lived link for admins and the owner. */
export const documentUrl = ({ publicId, format, resourceType }) => (resourceType === 'dev'
  ? `http://localhost:${env.PORT}/api/uploads/dev/${publicId}`
  : cloudinary.utils.private_download_url(publicId, format, { resource_type: resourceType, type: 'authenticated', expires_at: Math.floor(Date.now() / 1000) + 600 }));
