import { lazy, startTransition, Suspense, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, IndianRupee, KeyRound, ShieldCheck, Timer } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { Skeleton } from '@/components/ui/card.jsx';
import { useDocumentTitle } from '@/components/layout/PageTitle.jsx';
import { NumberTicker } from '@/components/motion/index.jsx';
import { RescueRide } from '@/features/landing/RescueRide.jsx';
import { api } from '@/lib/api.js';
import { DemoTip } from '@/components/layout/DemoNote.jsx';
import { useSlow } from '@/hooks/useSlow.js';
import { publicQuery, publicRequest } from '@/lib/publicQuery.js';
import { cn } from '@/lib/utils.js';

const live = { ...publicQuery, refetchInterval: 60_000 };
const pill = 'inline-flex items-center gap-2 rounded-full border border-line bg-surface/70 px-3.5 py-1 text-sm font-medium text-muted';
const textLink = 'font-semibold text-primary underline decoration-primary/40 underline-offset-4 hover:decoration-primary';

function Hero({ active }) {
  const { t } = useTranslation();
  const h = (k, o) => t(`landing.hero.${k}`, o);
  return (
    <section className="relative -mt-19 overflow-hidden pt-19">
      <div className="aurora grain"><i /><i /><i /></div>
      <div className="container-page grid items-center gap-5 pt-7 pb-8 sm:pt-10 lg:min-h-[min(34rem,74vh)] lg:grid-cols-[1.05fr_1fr] lg:gap-6 lg:pt-6">
        <div>
          <p className={cn(pill, 'mb-3 sm:mb-5')}>{h('trust')}</p>
          <h1 className="text-[clamp(1.8rem,8.8vw,2.6rem)] sm:text-5xl lg:text-[clamp(2.6rem,4.5vw,3.85rem)] font-extrabold">
            <span className="block">{h('title1')}</span>
            <span className="block text-primary">{h('title2')}</span>
          </h1>
          <p className="mt-3 max-w-xl text-muted sm:mt-5 sm:text-xl">{h('text')}</p>
          <Button asChild variant="accent" size="lg" className="mt-5 sm:mt-8"><Link to="/register?role=donor">{h('donate')}<ArrowRight /></Link></Button>
          <p className="mt-3 text-sm text-muted sm:mt-4 sm:text-base">
            <span className="inline-block">{h('ngoAsk')} <Link to="/register?role=ngo" className={textLink}>{h('ngo')}</Link></span>
            <span aria-hidden="true"> · </span>
            <span className="inline-block">{h('helpAsk')} <Link to="/register?role=volunteer" className={textLink}>{h('volunteer')}</Link></span>
          </p>
        </div>
        <div className="relative mx-auto w-full max-w-[32rem] lg:max-w-none">
          <RescueRide />
          {active > 0 && (
            <p className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-surface px-4 py-1.5 text-sm font-medium whitespace-nowrap shadow-card sm:bottom-4 sm:py-2">
              <span className="size-2 rounded-full bg-accent" />{h('live', { count: active })}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

const PROMISES = [['time', Timer], ['free', IndianRupee], ['privacy', ShieldCheck], ['proof', KeyRound]];

/** Shown until there are rescues to count: four facts that need no data. */
function Promises({ className, ...props }) {
  const { t } = useTranslation();
  const p = (k) => t(`landing.promise.${k}`);
  return (
    <div className={className} {...props}>
      <p className={cn(pill, 'mb-6')}><span aria-hidden="true" className="pulse-dot" />{p('pilot')}</p>
      <dl className="grid grid-cols-2 gap-y-6 lg:grid-cols-4">
        {PROMISES.map(([k, Icon]) => (
          <div key={k} className="flex flex-col-reverse justify-end pr-4">
            <dt className="mt-1 text-sm text-balance text-muted">{p(k)}</dt>
            <dd className="font-display text-4xl font-bold sm:text-5xl"><Icon aria-hidden="true" className="mb-2 size-6 text-primary" />{p(`${k}V`)}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-6 flex flex-wrap gap-x-8 gap-y-3 text-sm text-muted sm:text-base">
        <span>{p('ngoAsk')} <Link to="/register?role=ngo" className={textLink}>{p('ngo')} <span aria-hidden="true">→</span></Link></span>
        <span>{p('rideAsk')} <Link to="/register?role=volunteer" className={textLink}>{p('ride')} <span aria-hidden="true">→</span></Link></span>
      </p>
    </div>
  );
}

function Stats({ query }) {
  const { t } = useTranslation();
  const s = query.data;
  const items = [['mealsToday', s?.today.meals], ['active', s?.activeRescues], ['total', s?.total.meals], ['co2', s?.total.co2eKg]]
    .filter(([, v]) => !s || Math.round(v) > 0); // never a zero
  const slow = useSlow(!s, 4000);
  // Numbers (or their placeholders) for the first seconds, promises when the
  // server is slow, unreachable or has nothing to count yet.
  const promises = s ? s.total.meals === 0 : slow || query.isError;
  const layer = (shown) => ({
    className: cn('transition-[opacity,visibility] duration-500 [grid-area:1/1]', !shown && 'invisible opacity-0'),
    'aria-hidden': !shown || undefined,
  });
  return (
    <section aria-label={t('landing.stats.label')} className="border-y border-line bg-surface">
      {/* Both layers always take their space, so nothing moves when they swap. */}
      <div className="container-page relative grid items-center py-10">
        {!promises && s && <span className="absolute top-3 right-5 sm:right-8"><DemoTip /></span>}
        <Promises {...layer(promises)} />
        <div {...layer(!promises)}>
          <dl className="grid grid-cols-2 gap-y-6 lg:grid-cols-4">
            {items.map(([k, v]) => (
              <div key={k} className="flex flex-col-reverse justify-end pr-4">
                <dt className="mt-1 text-sm text-muted">{t(`landing.stats.${k}`)}</dt>
                <dd className="font-display text-4xl font-bold sm:text-5xl">{s ? <NumberTicker value={v} /> : <Skeleton className="h-10 w-24 sm:h-12" />}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}

const Below = lazy(() => import('@/features/landing/Below.jsx'));

/** Lets the first screen paint, then renders the rest without blocking input. */
function useAfterPaint() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => startTransition(() => setReady(true)), 60);
    return () => clearTimeout(id);
  }, []);
  return ready;
}

export default function Landing() {
  const { t } = useTranslation();
  useDocumentTitle(t('landing.docTitle'), true);
  const ready = useAfterPaint();
  const stats = useQuery({ queryKey: ['public', 'stats'], queryFn: () => api.get('/public/stats', publicRequest), ...live });
  const points = useQuery({ queryKey: ['public', 'points'], queryFn: () => api.get('/public/live-points', publicRequest), ...live });
  const space = <div className="min-h-screen" />;
  return (
    <>
      <Hero active={stats.data?.activeRescues} />
      <Stats query={stats} />
      {ready ? <Suspense fallback={space}><Below points={points.data?.points} /></Suspense> : space}
    </>
  );
}
