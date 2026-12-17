import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/card.jsx';
import { EmptyState } from '@/components/ui/empty.jsx';
import { QueryState } from '@/components/ui/states.jsx';
import { PageTitle } from '@/components/layout/PageTitle.jsx';
import { api } from '@/lib/api.js';
import { formatWhen } from '@/lib/format.js';

export default function History() {
  const { t, i18n } = useTranslation();
  const q = useQuery({ queryKey: ['task', 'history'], queryFn: () => api.get('/tasks/history') });
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title={t('offers.history')} />
      <QueryState query={q}>
        {({ tasks }) => (tasks.length ? (
          <ul className="divide-y divide-line rounded-card border border-line bg-surface">
            {tasks.map((x) => (
              <li key={x.id} className="flex items-center justify-between gap-3 p-4">
                <div className="min-w-0"><p className="truncate font-semibold">{x.title}</p><p className="text-sm text-muted">{t('donation.servings', { count: x.servings ?? 0 })}, {formatWhen(x.deliveredAt ?? x.createdAt, i18n.resolvedLanguage)}</p></div>
                <Badge tone={x.status === 'delivered' ? 'green' : 'neutral'}>{t(x.status === 'delivered' ? 'offers.delivered' : 'offers.released')}</Badge>
              </li>
            ))}
          </ul>
        ) : <EmptyState title={t('donation.list.emptyPast')} />)}
      </QueryState>
    </div>
  );
}
