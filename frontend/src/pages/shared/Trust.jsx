import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Card } from '@/components/ui/card.jsx';
import { QueryState } from '@/components/ui/states.jsx';
import { PageTitle } from '@/components/layout/PageTitle.jsx';
import { ease, NumberTicker } from '@/components/motion/index.jsx';
import { useAuth } from '@/features/auth/AuthContext.jsx';
import { api } from '@/lib/api.js';
import { formatWhen } from '@/lib/format.js';
import { cn } from '@/lib/utils.js';

const MINE = { donor: ['donation_completed', 'late_cancel'], ngo: ['receipt_confirmed'], volunteer: ['delivery_completed', 'pickup_on_time', 'pickup_late', 'task_released'] };
const SHARED = ['rating_5', 'rating_4', 'rating_2', 'rating_1', 'complaint_upheld'];
const Delta = ({ n }) => <span className={cn('tabular font-bold', n > 0 ? 'text-primary' : 'text-danger')}>{n > 0 ? `+${n}` : `−${Math.abs(n)}`}</span>;

export default function Trust() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const q = useQuery({ queryKey: ['trust'], queryFn: () => api.get('/users/me/trust'), staleTime: 0 });
  return (
    <div className="mx-auto grid max-w-5xl gap-5">
      <PageTitle title={t('impact.trust.title')}>{t('impact.trust.text')}</PageTitle>
      <QueryState query={q}>
        {(d) => (
          <div className="grid items-start gap-5 lg:grid-cols-[20rem_1fr]">
            <div className="grid gap-5">
              <Card className="grid justify-items-center">
                <div className="relative grid size-48 place-items-center">
                  <svg viewBox="0 0 120 120" className="absolute inset-0 -rotate-90" aria-hidden="true">
                    <circle cx="60" cy="60" r="52" fill="none" stroke="var(--c-raised)" strokeWidth="10" />
                    <motion.circle cx="60" cy="60" r="52" fill="none" stroke="var(--c-primary)" strokeWidth="10" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: d.score / 100 }} transition={{ duration: 1.1, ease }} />
                  </svg>
                  <span className="font-display text-5xl font-extrabold"><NumberTicker value={d.score} /></span>
                </div>
              </Card>
              <Card><h2 className="mb-2 text-lg font-bold">{t('impact.trust.rules')}</h2><ul className="divide-y divide-line">{[...(MINE[user.role] ?? []), ...SHARED].map((r) => <li key={r} className="flex justify-between gap-3 py-2 text-sm"><span>{t(`impact.trust.reason.${r}`)}</span><Delta n={d.rules[r]} /></li>)}</ul></Card>
            </div>
            <Card><h2 className="mb-2 text-lg font-bold">{t('impact.trust.history')}</h2>
              {d.events.length ? <ul className="divide-y divide-line">{d.events.map((e) => <li key={e.id} className="flex items-center gap-4 py-3"><span className="min-w-0 flex-1"><span className="block font-semibold">{t(`impact.trust.reason.${e.reason}`)}</span><span className="block truncate text-sm text-muted">{[e.donation, formatWhen(e.at, i18n.resolvedLanguage)].filter(Boolean).join(', ')}</span></span><Delta n={e.delta} /><span className="tabular w-8 text-right text-sm text-muted">{e.scoreAfter}</span></li>)}</ul> : <p className="py-6 text-muted">{t('impact.trust.none')}</p>}
            </Card>
          </div>
        )}
      </QueryState>
    </div>
  );
}
