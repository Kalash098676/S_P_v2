import { useInfiniteQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { Card } from '@/components/ui/card.jsx';
import { EmptyState } from '@/components/ui/empty.jsx';
import { QueryState } from '@/components/ui/states.jsx';
import { PageTitle } from '@/components/layout/PageTitle.jsx';
import { NotificationItem, useReadNotification } from '@/features/live/NotificationBell.jsx';
import { api } from '@/lib/api.js';

export default function Notifications() {
  const { t } = useTranslation();
  const read = useReadNotification();
  const q = useInfiniteQuery({
    queryKey: ['notifications', 'all'],
    queryFn: ({ pageParam }) => api.get(`/notifications${pageParam ? `?before=${encodeURIComponent(pageParam)}` : ''}`),
    initialPageParam: null,
    getNextPageParam: (p) => (p.hasMore ? p.notifications.at(-1).createdAt : undefined),
  });
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title={t('notify.title')} action={q.data?.pages[0].unread > 0 && <Button variant="secondary" onClick={() => read.mutate('all')}>{t('notify.readAll')}</Button>} />
      <QueryState query={q}>
        {({ pages }) => {
          const list = pages.flatMap((p) => p.notifications);
          if (!list.length) return <EmptyState title={t('notify.empty')} />;
          return (
            <>
              <Card className="p-2 sm:p-2">{list.map((n) => <NotificationItem key={n.id} n={n} onOpen={(x) => !x.readAt && read.mutate(x.id)} />)}</Card>
              {q.hasNextPage && <Button variant="outline" className="mx-auto mt-5 flex" loading={q.isFetchingNextPage} onClick={() => q.fetchNextPage()}>{t('donation.list.more')}</Button>}
            </>
          );
        }}
      </QueryState>
    </div>
  );
}
