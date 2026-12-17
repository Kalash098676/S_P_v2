import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api, tokenStore } from '@/lib/api.js';
import i18n from '@/locales/index.js';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

/**
 * Login relies on the httpOnly cookie. Some browsers refuse cross-site
 * cookies, so after login we check whether it stuck, and only if it did not
 * do we keep the token for this tab and send it as a Bearer header.
 */
export function AuthProvider({ children }) {
  const qc = useQueryClient();
  const [state, setState] = useState({ status: 'loading', user: null });

  const refresh = useCallback(async () => {
    try {
      const { user } = await api.get('/auth/me');
      setState({ status: 'in', user });
    } catch (err) {
      if (err.status === 401) tokenStore.set(null);
      setState({ status: err.status === 401 ? 'out' : 'error', user: null, error: err });
    }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const start = useCallback(async ({ user, token }) => {
    tokenStore.set(null);
    await api.get('/auth/me').catch((err) => { if (err.status === 401) tokenStore.set(token); });
    qc.clear();
    setState({ status: 'in', user });
    if (user.language !== i18n.resolvedLanguage) api.patch('/users/me', { language: i18n.resolvedLanguage }).catch(() => {});
  }, [qc]);

  const logout = useCallback(async (everywhere = false) => {
    await api.post('/auth/logout', { everywhere });
    tokenStore.set(null);
    qc.clear();
    setState({ status: 'out', user: null });
  }, [qc]);

  const setUser = useCallback((user) => setState((s) => ({ ...s, user })), []);
  const value = useMemo(() => ({ ...state, start, logout, refresh, setUser }), [state, start, logout, refresh, setUser]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
