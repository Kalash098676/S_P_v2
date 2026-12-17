import { Link } from 'react-router';
import { Popover } from 'radix-ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Bell } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { Skeleton } from '@/components/ui/card.jsx';
import { api } from '@/lib/api.js';
import { formatAgo } from '@/lib/format.js';
import { cn } from '@/lib/utils.js';

export function useReadNotification() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api.patch(id === 'all' ? '/notifications/read-all' : `/notifications/${id}/read`),
    onSuccess: (r) => { qc.setQueryData(['unread'], r); qc.invalidateQueries({ queryKey: ['notifications'] }); },
  });
}

export function NotificationItem({ n, onOpen }) {
  const { t, i18n } = useTranslation();
  const key = `notify.t.${n.type}`;
  const body = (
    <>
      <span aria-hidden="true" className={cn('mt-2 size-2 shrink-0 rounded-full', n.readAt ? 'bg-transparent' : 'bg-accent')} />
      <span className="min-w-0"><span className={cn('block break-words', !n.readAt && 'font-semibold')}>{i18n.exists(key) ? t(key, n.params) : n.type}</span><span className="text-sm text-muted">{formatAgo(n.createdAt, i18n.resolvedLanguage)}</span></span>
    </>
  );
  const cls = 'flex w-full gap-3 rounded-control px-3 py-2.5 text-left transition-colors hover:bg-raised';
  return n.link ? <Link to={n.link} onClick={() => onOpen(n)} className={cls}>{body}</Link> : <button type="button" onClick={() => onOpen(n)} className={cls}>{body}</button>;
}

export function NotificationBell() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const count = useQuery({ queryKey: ['unread'], queryFn: () => api.get('/notifications/unread-count'), refetchInterval: 120_000 });
  const list = useQuery({ queryKey: ['notifications', 'recent'], queryFn: () => api.get('/notifications?limit=8'), enabled: open });
  const read = useReadNotification();
  const unread = count.data?.unread ?? 0;
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={unread ? t('notify.unread', { count: unread }) : t('notify.title')}>
          <Bell />
          {unread > 0 && <motion.span key={unread} initial={{ scale: 0.4 }} animate={{ scale: 1 }} className="tabular absolute top-1 right-1 grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1 text-[.7rem] font-bold text-white dark:text-[#14211a]">{unread > 99 ? '99+' : unread}</motion.span>}
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={8} className="z-50 w-[min(24rem,94vw)] rounded-card border border-line bg-surface p-2 shadow-float transition-opacity starting:opacity-0">
          <div className="flex items-center justify-between px-3 py-1"><p className="font-bold">{t('notify.title')}</p>{unread > 0 && <Button variant="ghost" size="sm" onClick={() => read.mutate('all')}>{t('notify.readAll')}</Button>}</div>
          <div className="max-h-96 overflow-y-auto">
            {!list.data ? <Skeleton className="m-2 h-24" /> : list.data.notifications.length ? list.data.notifications.map((n) => <NotificationItem key={n.id} n={n} onOpen={(x) => { setOpen(false); if (!x.readAt) read.mutate(x.id); }} />) : <p className="px-3 py-8 text-center text-muted">{t('notify.empty')}</p>}
          </div>
          <Button asChild variant="secondary" className="mt-2 w-full"><Link to="/app/notifications" onClick={() => setOpen(false)}>{t('notify.all')}</Link></Button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
