import { useState } from 'react';
import { Link } from 'react-router';
import { motion } from 'framer-motion';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { EmptyState } from '@/components/ui/empty.jsx';
import { QueryState } from '@/components/ui/states.jsx';
import { Tabs } from '@/components/ui/tabs.jsx';
import { PageTitle } from '@/components/layout/PageTitle.jsx';
import { stagger } from '@/components/motion/index.jsx';
import { useAuth } from '@/features/auth/AuthContext.jsx';
import { DonationCard } from '@/features/donations/DonationCard.jsx';
import { api } from '@/lib/api.js';

export default function Donations() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [scope, setScope] = useState('active');
  const query = useInfiniteQuery({
    queryKey: ['donations', scope],
    queryFn: ({ pageParam }) => api.get(`/donations?scope=${scope}&page=${pageParam}`),
    initialPageParam: 1,
    getNextPageParam: (p) => (p.page < p.pages ? p.page + 1 : undefined),
  });
  const donor = user.role === 'donor';
  const add = <Button asChild variant="accent"><Link to="/app/donate"><Plus />{t('donation.form.title')}</Link></Button>;
  return (
    <div className="mx-auto max-w-5xl">
      <PageTitle title={t(`donation.list.${{ ngo: 'titleNgo', admin: 'titleAdmin' }[user.role] ?? 'title'}`)} action={donor && add} />
      <Tabs label={t('donation.list.title')} value={scope} onChange={setScope} tabs={[['active', t('donation.list.active')], ['past', t('donation.list.past')]]}>
        <QueryState query={query}>
          {({ pages }) => {
            const list = pages.flatMap((p) => p.donations);
            if (!list.length) return <EmptyState title={t(scope === 'past' ? 'donation.list.emptyPast' : donor ? 'donation.list.emptyDonor' : 'donation.list.emptyNgo')} action={donor && scope === 'active' && add} />;
            return (
              <>
                <motion.ul key={scope} variants={stagger} initial="hidden" animate="show" className="grid gap-4 xl:grid-cols-2">{list.map((d) => <DonationCard key={d.id} d={d} />)}</motion.ul>
                {query.hasNextPage && <Button variant="outline" className="mx-auto mt-6 flex" loading={query.isFetchingNextPage} onClick={() => query.fetchNextPage()}>{t('donation.list.more')}</Button>}
              </>
            );
          }}
        </QueryState>
      </Tabs>
    </div>
  );
}
