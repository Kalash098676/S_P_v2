const HOSTED = 'https://shareplate-v2-api.onrender.com';
const LOCAL = 'http://localhost:5000';

/** A production build never falls back to localhost, even with no env file. */
export function resolveUrl(value, isProd) {
  const url = value?.trim().replace(/\/+$/, '');
  if (isProd && (!url || /\/\/(localhost|127\.0\.0\.1)/.test(url))) return HOSTED;
  return url || LOCAL;
}

const { VITE_API_BASE_URL, VITE_SOCKET_URL, PROD } = import.meta.env;
export const API_URL = resolveUrl(VITE_API_BASE_URL, PROD).replace(/\/api$/, '');
export const SOCKET_URL = resolveUrl(VITE_SOCKET_URL || VITE_API_BASE_URL, PROD).replace(/\/api$/, '');
