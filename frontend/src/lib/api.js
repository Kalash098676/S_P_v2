import { API_URL } from './config.js';

const KEY = 'sp-token';
/** Only used when the browser refuses the cross-site login cookie. */
export const tokenStore = {
  get: () => { try { return sessionStorage.getItem(KEY); } catch { return null; } },
  set: (t) => { try { t ? sessionStorage.setItem(KEY, t) : sessionStorage.removeItem(KEY); } catch { /* storage blocked */ } },
};

export class ApiError extends Error {
  constructor({ message, code, status = 0, fields, ...extra }) {
    super(message);
    Object.assign(this, { code, status, fields, ...extra });
  }
}

export async function request(path, { method = 'GET', body, signal, raw = false, timeout = 45_000 } = {}) {
  const isForm = body instanceof FormData;
  const token = tokenStore.get();
  const signals = [AbortSignal.timeout(timeout), signal].filter(Boolean);
  let res;
  try {
    res = await fetch(`${API_URL}/api${path}`, {
      method,
      credentials: 'include',
      signal: AbortSignal.any ? AbortSignal.any(signals) : signals[0],
      headers: {
        ...(body && !isForm && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: isForm ? body : body && JSON.stringify(body),
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    if (import.meta.env.DEV && err instanceof TypeError) {
      console.warn(`[api] ${method} ${path} got no answer. The API may be blocking this origin (CORS): add it to CLIENT_URL on the server.`, { origin: window.location.origin, API_URL });
    }
    throw new ApiError({ code: 'NETWORK', message: 'Cannot reach the server, try again in a minute' });
  }
  if (raw && res.ok) return res;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError({ status: res.status, message: 'Cannot reach the server, try again in a minute', code: 'NETWORK', ...data?.error });
  }
  return data;
}

export const api = {
  get: (p, o) => request(p, o),
  post: (p, body, o) => request(p, { ...o, method: 'POST', body }),
  patch: (p, body, o) => request(p, { ...o, method: 'PATCH', body }),
  delete: (p, o) => request(p, { ...o, method: 'DELETE' }),
};
