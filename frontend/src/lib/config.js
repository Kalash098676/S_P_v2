const HOSTED = 'https://s-p-v2.onrender.com';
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

/** Set while demo data is in the database: adds a short note to the footer and the public numbers. See docs/DEPLOYMENT.md. */
export const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true';
/** Shown in the footer. Without VITE_CONTACT_EMAIL there is no contact link. */
export const CONTACT_EMAIL = import.meta.env.VITE_CONTACT_EMAIL?.trim() || '';
export const GITHUB_URL = import.meta.env.VITE_GITHUB_URL || 'https://github.com/Kalash098676/S_P_v2';
/** Free from carto.com/basemaps/apikey. It is visible in the browser, so restrict it to your website there. */
export const CARTO_KEY = import.meta.env.VITE_CARTO_KEY || '';

export const DEMO_ADMIN = {
  email: import.meta.env.VITE_DEMO_ADMIN_EMAIL?.trim() || '',
  password: import.meta.env.VITE_DEMO_ADMIN_PASSWORD?.trim() || '',
};
