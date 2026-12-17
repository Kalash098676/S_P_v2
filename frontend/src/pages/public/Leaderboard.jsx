import { useState } from 'react';
import { Link } from 'react-router';
import { motion } from 'framer-motion';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { EmptyState } from '@/components/ui/empty.jsx';
import { QueryState } from '@/components/ui/states.jsx';
import { Tabs } from '@/components/ui/tabs.jsx';
import { PageTitle } from '@/components/layout/PageTitle.jsx';
import { ease, NumberTicker, stagger, staggerItem } from '@/components/motion/index.jsx';
import { BoardRules, BoardStats, OpenPodium, useBoardStats } from '@/features/landing/BoardExtras.jsx';
import { api } from '@/lib/api.js';
import { useSlow } from '@/hooks/useSlow.js';
import { publicQuery, publicRequest } from '@/lib/publicQuery.js';
import { cn, formatNumber } from '@/lib/utils.js';

const CTA = { donor: 'donate', ngo: 'ngo', volunteer: 'volunteer' };
const HEIGHT = { 1: 'h-40 sm:h-48', 2: 'h-30 sm:h-36', 3: 'h-24 sm:h-28' };

export default function Leaderboard() {
  const { t, i18n } = useTranslation();
  const [role, setRole] = useState('donor');
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['leaderboard', role], queryFn: () => api.get(`/public/leaderboard?role=${role}`, publicRequest), ...publicQuery });
  const unreachable = q.isError && !(q.error.status >= 400);
  const slow = useSlow(q.data === undefined, 8000) || unreachable;
  const stats = useBoardStats();
  const first = stats.view === 'first';
  // Cancel first: a try that is waiting for its turn would swallow the new one.
  const again = (queryKey) => qc.cancelQueries({ queryKey }).then(() => qc.refetchQueries({ queryKey }));
  const retry = () => { again(['leaderboard', role]); if (!stats.data) again(['public', 'stats']); };
  const join = (variant) => <Button asChild variant={variant}><Link to={`/register?role=${role}`}>{t(`landing.hero.${CTA[role]}`)}</Link></Button>;
  // The first-month card already says "be the first" and "connecting", so the tab stays short.
  const short = (line) => <><OpenPodium /><div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-3 text-center"><p className="text-muted">{t(line)}</p>{join('secondary')}</div></>;
  return (
    <div className="container-page max-w-3xl pt-10">
      <PageTitle title={t('map.board.title')}>{t('map.board.text')}</PageTitle>
      <BoardStats stats={stats} onRetry={retry} />
      <div className="mt-8"><Tabs label={t('map.board.title')} value={role} onChange={setRole} tabs={['donor', 'ngo', 'volunteer'].map((r) => [r, t(`map.board.${r}`)])}>
        {stats.unreachable && q.data === undefined && (!q.isError || unreachable) ? short('map.board.waiting') : slow && q.data === undefined && (!q.isError || unreachable) ? (
          <EmptyState title={t('map.board.empty')} action={<Button variant="secondary" onClick={retry}>{t('common.retry')}</Button>}>
            {t('map.board.emptyText')}
            <span role="status" className="mt-2 block text-sm">{t(q.isFetching ? 'common.stillConnecting' : 'common.offline')}</span>
          </EmptyState>
        ) : <QueryState query={q}>
          {({ rows }) => {
            if (!rows.length && first) return short(`map.board.${role}None`);
            if (!rows.length) return <><OpenPodium /><EmptyState title={t('map.board.empty')} action={join('accent')}>{t('map.board.emptyText')}</EmptyState></>;
            const podium = rows.length >= 3 ? [2, 1, 3] : [];
            return (
              <div key={role}>
                {podium.length > 0 && (
                  <div aria-hidden="true" className="mb-8 grid grid-cols-3 items-end gap-2 sm:gap-4">
                    {podium.map((n) => (
                      <div key={n} className="grid gap-2 text-center">
                        <p className="line-clamp-2 text-sm font-bold sm:text-base">{rows[n - 1].name}</p>
                        <motion.div initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: 0.6, delay: (3 - n) * 0.12, ease }} className={cn('grid origin-bottom content-start justify-items-center rounded-t-card pt-4', HEIGHT[n], n === 1 ? 'bg-accent text-[#14211a]' : 'bg-soft text-primary')}>
                          <span className="font-display text-4xl font-extrabold">{n}</span><span className="text-sm font-semibold"><NumberTicker value={rows[n - 1].meals} /></span>
                        </motion.div>
                      </div>
                    ))}
                  </div>
                )}
                <motion.ol variants={stagger} initial="hidden" animate="show" className="divide-y divide-line rounded-card border border-line bg-surface">
                  {rows.map((r, i) => (
                    <motion.li variants={staggerItem} key={`${r.name}${i}`} className="flex items-center gap-4 px-5 py-3.5">
                      <span className="tabular w-6 font-display text-lg font-extrabold text-muted">{i + 1}</span>
                      <span className="min-w-0 flex-1"><span className="block truncate font-bold">{r.name}</span><span className="text-sm text-muted">{[r.city, t('map.board.rescues', { count: r.rescues })].filter(Boolean).join(', ')}</span></span>
                      <span className="tabular font-bold text-primary">{t('map.board.meals', { n: formatNumber(r.meals, i18n.resolvedLanguage) })}</span>
                    </motion.li>
                  ))}
                </motion.ol>
              </div>
            );
          }}
        </QueryState>}
      </Tabs></div>
      <BoardRules role={role} />
    </div>
  );
}
