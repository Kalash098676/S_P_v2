import { lazy, Suspense, useRef } from 'react';
import { Link } from 'react-router';
import { useInView } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { Skeleton } from '@/components/ui/card.jsx';

const MapView = lazy(() => import('@/components/map/MapView.jsx'));

/** points is undefined until the server has answered. */
export function MapPreview({ points }) {
  const { t } = useTranslation();
  const ref = useRef(null);
  const near = useInView(ref, { once: true, margin: '300px' });
  const markers = (points ?? []).map((p, i) => ({ id: i, kind: 'donation', lat: p.lat, lng: p.lng, label: t('landing.stats.active') }));
  return (
    <section className="border-y border-line bg-surface py-16" aria-labelledby="map">
      <div className="container-page grid items-center gap-8 lg:grid-cols-[1fr_1.6fr] lg:gap-12">
        <div>
          <h2 id="map" className="text-2xl font-bold sm:text-4xl">{t('landing.map.title')}</h2>
          <p className="mt-3 text-lg text-muted">{t('landing.map.text')}</p>
          <Button asChild variant="secondary" size="lg" className="mt-6"><Link to="/map">{t('landing.map.open')}</Link></Button>
        </div>
        <div ref={ref} className="relative isolate h-[24rem] overflow-hidden rounded-card border border-line shadow-float">
          {near ? <Suspense fallback={<Skeleton className="size-full" />}><MapView markers={markers} label={t('nav.map')} /></Suspense> : <Skeleton className="size-full" />}
          {points?.length === 0 && <p role="status" className="absolute top-4 left-1/2 z-10 -translate-x-1/2 rounded-full border border-line bg-surface px-4 py-2 text-sm font-medium whitespace-nowrap shadow-card">{t('landing.map.none')}</p>}
        </div>
      </div>
    </section>
  );
}
