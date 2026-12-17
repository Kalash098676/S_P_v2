import { lazy, startTransition, Suspense, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { Skeleton } from '@/components/ui/card.jsx';
import { NumberTicker } from '@/components/motion/index.jsx';
import { HeroGlobe } from '@/components/three/HeroGlobe.jsx';
import { api } from '@/lib/api.js';
import { prefersReducedMotion } from '@/lib/device.js';

const live = { refetchInterval: 60_000, retry: 2 };

/** Smooth scrolling on the landing page only, loaded after first paint. */
function useLenis() {
  useEffect(() => {
    if (prefersReducedMotion() || matchMedia('(pointer: coarse)').matches) return undefined;
    let lenis;
    let dead = false;
    import('lenis').then(({ default: Lenis }) => { if (!dead) lenis = new Lenis({ autoRaf: true, lerp: 0.12 }); });
    return () => { dead = true; lenis?.destroy(); };
  }, []);
}

function Hero({ points, active }) {
  const { t } = useTranslation();
  return (
    <section className="relative -mt-19 overflow-hidden pt-19">
      <div className="aurora grain"><i /><i /><i /></div>
      <div className="container-page grid items-center gap-6 pt-12 pb-16 lg:min-h-[min(40rem,82vh)] lg:grid-cols-[1.05fr_1fr] lg:pt-6">
        <div>
          <h1 className="text-[clamp(2.5rem,4.5vw,3.85rem)] font-extrabold">
            <span className="block">{t('landing.hero.title1')}</span>
            <span className="block text-primary">{t('landing.hero.title2')}</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg text-muted sm:text-xl">{t('landing.hero.text')}</p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Button asChild variant="accent" size="lg"><Link to="/register?role=donor">{t('landing.hero.donate')}<ArrowRight /></Link></Button>
            <Button asChild size="lg"><Link to="/register?role=ngo">{t('landing.hero.ngo')}</Link></Button>
            <Button asChild variant="outline" size="lg"><Link to="/register?role=volunteer">{t('landing.hero.volunteer')}</Link></Button>
          </div>
        </div>
        <div className="relative mx-auto w-full max-w-[25rem] lg:max-w-none">
          <HeroGlobe points={points} alt={t('landing.hero.globeAlt')} />
          {active !== undefined && (
            <p className="glass absolute bottom-[6%] left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full px-4 py-2 text-sm font-medium whitespace-nowrap shadow-card">
              <span className={`size-2 rounded-full ${active ? 'bg-accent' : 'bg-muted'}`} />
              {t(active ? 'landing.hero.live' : 'landing.hero.live_zero', { count: active })}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

function Stats({ query }) {
  const { t } = useTranslation();
  const s = query.data;
  const items = [['mealsToday', s?.today.meals], ['active', s?.activeRescues], ['total', s?.total.meals], ['co2', s?.total.co2eKg]];
  return (
    <section aria-label={t('landing.stats.label')} className="border-y border-line bg-surface">
      <dl className="container-page grid grid-cols-2 gap-y-8 py-10 lg:grid-cols-4">
        {items.map(([k, v]) => (
          <div key={k} className="flex flex-col-reverse justify-end pr-4">
            <dt className="mt-1 text-sm text-muted">{t(`landing.stats.${k}`)}</dt>
            <dd className="font-display text-4xl font-extrabold sm:text-5xl">
              {query.isPending ? <Skeleton className="h-12 w-24" /> : s ? <NumberTicker value={v} /> : <span aria-label={t('common.offline')}>–</span>}
            </dd>
          </div>
        ))}
      </dl>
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
  useLenis();
  const ready = useAfterPaint();
  const stats = useQuery({ queryKey: ['public', 'stats'], queryFn: () => api.get('/public/stats'), ...live });
  const points = useQuery({ queryKey: ['public', 'points'], queryFn: () => api.get('/public/live-points'), ...live });
  const list = points.data?.points ?? [];
  const space = <div className="min-h-screen" />;
  return (
    <>
      <Hero points={list} active={stats.data?.activeRescues} />
      <Stats query={stats} />
      {ready ? <Suspense fallback={space}><Below points={list} /></Suspense> : space}
    </>
  );
}
