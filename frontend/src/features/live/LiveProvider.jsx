import { useEffect } from 'react';
import { Outlet, useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/features/auth/AuthContext.jsx';
import { tokenStore } from '@/lib/api.js';
import { SOCKET_URL } from '@/lib/config.js';

/** Turns server events into cache updates. Screens only ever read the cache. */
export function LiveProvider() {
  const qc = useQueryClient();
  const nav = useNavigate();
  const { t, i18n } = useTranslation();
  const { refresh: refreshUser } = useAuth();
  useEffect(() => {
    const socket = io(SOCKET_URL, { withCredentials: true, auth: (cb) => cb({ token: tokenStore.get() }), reconnectionDelayMax: 15_000 });
    const refresh = (...keys) => keys.forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
    let first = true;
    socket.on('connect', () => {
      // Anything may have happened while the connection was down.
      if (!first) qc.invalidateQueries();
      first = false;
    });
    socket.on('notification:new', (n) => {
      qc.setQueryData(['unread'], (c) => ({ unread: (c?.unread ?? 0) + 1 }));
      refresh('notifications');
      if (n.type.startsWith('verification_')) { refresh('verification'); refreshUser(); }
      const key = `notify.t.${n.type}`;
      if (i18n.exists(key)) toast(t(key, n.params), { id: n.id, ...(n.link && { action: { label: t('common.open'), onClick: () => nav(n.link) } }) });
    });
    socket.on('donation:status', ({ id }) => {
      refresh('donations', 'task', 'dashboard', 'impact');
      qc.invalidateQueries({ queryKey: ['donation', id] });
      qc.invalidateQueries({ queryKey: ['route', id] });
    });
    socket.on('offer:new', () => refresh('offers', 'dashboard'));
    socket.on('offer:expired', () => refresh('offers', 'dashboard'));
    socket.on('task:location', ({ donationId, lng, lat, at }) => {
      qc.setQueryData(['route', donationId], (r) => r && { ...r, active: true, points: [...r.points, { lng, lat, at }] });
    });
    return () => socket.close();
  }, [qc, nav, t, i18n, refreshUser]);
  return <Outlet />;
}
