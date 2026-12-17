import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { EmptyState } from '@/components/ui/empty.jsx';
import { QueryState } from '@/components/ui/states.jsx';
import { PageTitle } from '@/components/layout/PageTitle.jsx';
import { api } from '@/lib/api.js';
import { DonationView } from '@/pages/shared/DonationDetail.jsx';

export default function ActiveTask() {
  const { t } = useTranslation();
  const q = useQuery({ queryKey: ['task'], queryFn: () => api.get('/tasks/active') });
  return (
    <div className="mx-auto max-w-6xl">
      <PageTitle title={t('offers.task')} />
      <QueryState query={q}>
        {({ donation }) => (donation
          ? <DonationView id={donation.id} card={donation} />
          : <EmptyState title={t('offers.noTask')} action={<Button asChild><Link to="/app/offers">{t('offers.title')}</Link></Button>}>{t('offers.noTaskText')}</EmptyState>)}
      </QueryState>
    </div>
  );
}
