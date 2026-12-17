import { Suspense } from 'react';
import { Link } from 'react-router';
import { Bike, CalendarClock, CircleCheck, HeartHandshake, Leaf, Route, Scale, ShieldCheck, UtensilsCrossed } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { MealsArea } from '@/components/charts/ChartCard.jsx';
import { Trend } from '@/components/charts/Trend.jsx';
import { DemoTip } from '@/components/layout/DemoNote.jsx';
import { Skeleton } from '@/components/ui/card.jsx';
import { NumberTicker, Reveal } from '@/components/motion/index.jsx';
import { BADGES, Medal } from '@/features/impact/Medal.jsx';
import { useSlow } from '@/hooks/useSlow.js';
import { api } from '@/lib/api.js';
import { publicQuery, publicRequest } from '@/lib/publicQuery.js';
import { cn, formatNumber } from '@/lib/utils.js';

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

const STATS = [['meals', UtensilsCrossed, (s) => s.total.meals], ['kg', Scale, (s) => s.total.kg, 'kg'], ['co2', Leaf, (s) => s.total.co2eKg, 'co2eKg'], ['active', Route, (s) => s.activeRescues, 'activeRescues'], ['ngos', HeartHandshake, (s) => s.ngos], ['volunteers', Bike, (s) => s.volunteers]];

/** Real totals for everyone, or an invitation while there are none. Never shows a zero. */
export function BoardStats({ stats: { data: s, view, unreachable }, onRetry }) {
  const { t } = useTranslation();
  const items = STATS.filter(([, , get]) => !s || Math.round(get(s)) > 0);
  const trends = Object.values(s?.change ?? {}).some((v) => v !== null);
  const layer = (shown) => ({
    className: cn('min-w-0 transition-[opacity,visibility] duration-500 [grid-area:1/1]', !shown && 'invisible opacity-0'),
    'aria-hidden': !shown || undefined,
  });
  return (
    <section aria-label={t(view === 'first' ? 'map.board.first.title' : 'map.board.stats.title')} className="grid rounded-card border border-line bg-surface p-5 shadow-card sm:p-7">
      {/* Both layers always take their space, so nothing moves when they swap. */}
      <div {...layer(view === 'first')}><FirstMonth unreachable={unreachable} onRetry={onRetry} /></div>
      <div {...layer(view !== 'first')}>
        <h2 className="flex items-center gap-1.5 text-xl font-bold">{t('map.board.stats.title')}<DemoTip /></h2>
        <p className={cn('min-h-5 text-sm text-muted', s && !trends && 'invisible')}>{t('chart.compared')}</p>
        <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3">
          {items.map(([k, Icon, get, key = k]) => (
            <div key={k} className="grid grid-cols-[auto_1fr] content-start items-start gap-x-3">
              <span aria-hidden="true" className="row-span-3 mt-0.5 grid size-9 place-items-center rounded-full bg-soft text-primary sm:size-11"><Icon className="size-4.5 sm:size-5" /></span>
              <dt className="order-2 col-start-2 text-sm text-balance text-muted">{t(`map.board.stats.${k}`)}</dt>
              <dd className="tabular order-1 col-start-2 h-9 font-display text-2xl font-bold sm:text-3xl">{s ? <NumberTicker value={get(s)} /> : <Skeleton className="h-8 w-16" />}</dd>
              <dd className="order-3 col-start-2 min-h-5"><Trend value={s?.change?.[key]} /></dd>
            </div>
          ))}
        </dl>
        {/* A server from before this chart existed sends no days. */}
        {(!s || s.series) && (
          <figure className="mt-6 border-t border-line pt-4">
            <figcaption className="text-sm text-muted">{t('map.board.stats.days')}</figcaption>
            <div className="mt-2 h-18">{s ? <Suspense fallback={<Skeleton className="h-full" />}><MealsArea data={s.series} spark /></Suspense> : <Skeleton className="h-full" />}</div>
          </figure>
        )}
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
    <section aria-labelledby="board-rules">
      <h2 id="board-rules" className="text-xl font-bold">{t('map.board.rules')}</h2>
      <ul className="mt-4 grid gap-4">
        {rules.map(([Icon, k]) => <li key={k} className="flex gap-3 text-sm text-muted"><span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-soft text-primary"><Icon className="size-4.5" /></span><span className="pt-1.5">{t(`map.board.${k}`)}</span></li>)}
      </ul>
    </section>
  );
}

export function BadgesExplained() {
  const { t, i18n } = useTranslation();
  return (
    <section aria-labelledby="board-badges" className="border-y border-line bg-surface py-12 sm:py-14">
      <div className="container-page max-w-5xl">
        <h2 id="board-badges" className="text-2xl font-bold">{t('map.board.badges.title')}</h2>
        <p className="mt-1 text-muted">{t('map.board.badges.text')}</p>
        <ul className="mt-6 grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
          {BADGES.map((b) => (
            <Reveal as="li" key={b.id} className="flex items-center gap-4">
              <Medal id={b.id} className="size-14 shrink-0" />
              <div><p className="font-bold">{t(`impact.badge.${b.id}`)}</p><p className="text-sm text-muted">{t(`map.board.badges.${b.field}`, { count: b.goal, n: formatNumber(b.goal, i18n.resolvedLanguage) })}</p></div>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}
