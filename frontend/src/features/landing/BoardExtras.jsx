import { Link } from 'react-router';
import { Bike, CalendarClock, CircleCheck, HeartHandshake, ShieldCheck, UtensilsCrossed } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { DemoBadge } from '@/components/layout/DemoBanner.jsx';
import { Skeleton } from '@/components/ui/card.jsx';
import { NumberTicker } from '@/components/motion/index.jsx';
import { useSlow } from '@/hooks/useSlow.js';
import { api } from '@/lib/api.js';
import { publicQuery, publicRequest } from '@/lib/publicQuery.js';
import { cn } from '@/lib/utils.js';

/** view: 'loading' for up to 4 seconds, then 'numbers', or 'first' when there is nothing to count or no answer. */
export function useBoardStats() {
  const { data, isError } = useQuery({ queryKey: ['public', 'stats'], queryFn: () => api.get('/public/stats', publicRequest), ...publicQuery, refetchInterval: 60_000 });
  const slow = useSlow(!data, 4000);
  const unreachable = !data && (slow || isError);
  const view = unreachable || data?.total.meals === 0 ? 'first' : data ? 'numbers' : 'loading';
  return { data, view, unreachable };
}

const STEPS = [['post', UtensilsCrossed], ['accept', HeartHandshake], ['deliver', Bike]];
const textLink = 'inline-flex min-h-11 items-center font-semibold text-primary underline-offset-4 hover:underline';

function FirstMonth({ unreachable, onRetry }) {
  const { t } = useTranslation();
  const f = (k) => t(`map.board.first.${k}`);
  return (
    <>
      <h2 className="text-lg font-bold">{f('title')}</h2>
      <p className="mt-1 max-w-xl text-muted">{f('text')}</p>
      <ol className="mt-4 grid grid-cols-3 gap-3 sm:gap-5">
        {STEPS.map(([k, Icon]) => (
          <li key={k} className="flex flex-col gap-2 text-sm font-semibold sm:flex-row sm:items-center sm:gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-soft text-primary"><Icon aria-hidden="true" className="size-5" /></span>{f(k)}
          </li>
        ))}
      </ol>
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1">
        <Button asChild variant="accent"><Link to="/register?role=donor">{t('landing.hero.donate')}</Link></Button>
        <Link to="/register?role=ngo" className={textLink}>{t('landing.hero.ngo')}</Link>
        <Link to="/register?role=volunteer" className={textLink}>{t('landing.hero.volunteer')}</Link>
      </div>
      {/* Its line is always reserved, so connecting does not move the page. */}
      <p role="status" className={cn('mt-1 flex min-h-8 flex-wrap items-center gap-x-3 text-sm text-muted', !unreachable && 'invisible')}>
        {f('connecting')}<button type="button" onClick={onRetry} className="min-h-8 font-semibold text-primary underline-offset-4 hover:underline">{t('common.retry')}</button>
      </p>
    </>
  );
}

/** Real totals for everyone, or an invitation while there are none. Never shows a zero. */
export function BoardStats({ stats: { data: s, view, unreachable }, onRetry }) {
  const { t } = useTranslation();
  const items = [['meals', s?.total.meals], ['kg', s?.total.kg], ['co2', s?.total.co2eKg], ['active', s?.activeRescues], ['ngos', s?.ngos], ['volunteers', s?.volunteers]]
    .filter(([, v]) => !s || Math.round(v) > 0);
  const layer = (shown) => ({
    className: cn('transition-[opacity,visibility] duration-500 [grid-area:1/1]', !shown && 'invisible opacity-0'),
    'aria-hidden': !shown || undefined,
  });
  return (
    <section aria-label={t(view === 'first' ? 'map.board.first.title' : 'map.board.stats.title')} className="mt-8 grid rounded-card border border-line bg-surface p-5 sm:p-6">
      {/* Both layers always take their space, so nothing moves when they swap. */}
      <div {...layer(view === 'first')}><FirstMonth unreachable={unreachable} onRetry={onRetry} /></div>
      <div {...layer(view !== 'first')}>
        <h2 className="flex flex-wrap items-center gap-2.5 text-lg font-bold">{t('map.board.stats.title')}<DemoBadge /></h2>
        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
          {items.map(([k, v]) => (
            <div key={k} className="flex flex-col-reverse justify-end">
              <dt className="mt-0.5 text-sm text-balance text-muted">{t(`map.board.stats.${k}`)}</dt>
              <dd className="tabular h-9 font-display text-3xl font-bold">{s ? <NumberTicker value={v} /> : <Skeleton className="h-8 w-16" />}</dd>
            </div>
          ))}
        </dl>
      </div>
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
