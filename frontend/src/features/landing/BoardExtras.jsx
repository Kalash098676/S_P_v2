import { CalendarClock, CircleCheck, ShieldCheck } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Skeleton } from '@/components/ui/card.jsx';
import { NumberTicker } from '@/components/motion/index.jsx';
import { useSlow } from '@/hooks/useSlow.js';
import { api } from '@/lib/api.js';
import { publicQuery, publicRequest } from '@/lib/publicQuery.js';
import { cn } from '@/lib/utils.js';

/** Real totals for everyone, zero included. A dash means not known yet. */
export function BoardStats() {
  const { t } = useTranslation();
  const { data: s, isError } = useQuery({ queryKey: ['public', 'stats'], queryFn: () => api.get('/public/stats', publicRequest), ...publicQuery, refetchInterval: 60_000 });
  const slow = useSlow(!s, 4000);
  const items = [['meals', s?.total.meals], ['kg', s?.total.kg], ['co2', s?.total.co2eKg], ['active', s?.activeRescues], ['ngos', s?.ngos], ['volunteers', s?.volunteers]];
  return (
    <section aria-labelledby="board-stats" className="mt-8 rounded-card border border-line bg-surface p-5 sm:p-6">
      <h2 id="board-stats" className="text-lg font-bold">{t('map.board.stats.title')}</h2>
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
        {items.map(([k, v]) => (
          <div key={k} className="flex flex-col-reverse justify-end">
            <dt className="mt-0.5 text-sm text-balance text-muted">{t(`map.board.stats.${k}`)}</dt>
            <dd className="tabular h-9 font-display text-3xl font-bold">{s ? <NumberTicker value={v} /> : slow || isError ? '–' : <Skeleton className="h-8 w-16" />}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

const STEP = { 1: 'h-28 sm:h-32', 2: 'h-20 sm:h-24', 3: 'h-14 sm:h-18' };

/** Three open places, for a month without rescues. */
export function OpenPodium() {
  const { t } = useTranslation();
  return (
    <div aria-hidden="true" className="mx-auto mb-6 grid w-full max-w-sm grid-cols-3 items-end gap-2">
      {[2, 1, 3].map((n) => (
        <div key={n} className="grid gap-1.5 text-center">
          <span className="text-xs text-muted sm:text-sm">{t('map.board.open')}</span>
          <div className={cn('grid place-items-center rounded-t-card border-2 border-b-0 border-dashed font-display text-3xl font-extrabold', STEP[n], n === 1 ? 'border-accent text-ink' : 'border-line text-muted')}>{n}</div>
        </div>
      ))}
    </div>
  );
}

export function BoardRules({ role }) {
  const { t } = useTranslation();
  const rules = [[CircleCheck, `${role}Rule`], [CalendarClock, 'monthRule'], [ShieldCheck, 'nameRule']];
  return (
    <section aria-labelledby="board-rules" className="mt-8">
      <h2 id="board-rules" className="text-lg font-bold">{t('map.board.rules')}</h2>
      <ul className="mt-3 grid gap-3 sm:grid-cols-3 sm:gap-5">
        {rules.map(([Icon, k]) => <li key={k} className="flex gap-3 text-sm text-muted sm:flex-col sm:gap-2"><Icon aria-hidden="true" className="size-5 shrink-0 text-primary" />{t(`map.board.${k}`)}</li>)}
      </ul>
    </section>
  );
}
