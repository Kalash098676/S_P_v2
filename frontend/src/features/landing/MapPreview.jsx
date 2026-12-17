import { lazy, Suspense, useRef } from 'react';
import { Link } from 'react-router';
import { useInView } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { Skeleton } from '@/components/ui/card.jsx';

const MapView = lazy(() => import('@/components/map/MapView.jsx'));

export function MapPreview({ points }) {
  const { t } = useTranslation();
  const ref = useRef(null);
  const near = useInView(ref, { once: true, margin: '300px' });
  const markers = points.map((p, i) => ({ id: i, kind: 'donation', lat: p.lat, lng: p.lng, label: t('landing.stats.active') }));
  return (
    <section className="container-page grid items-center gap-10 py-24 lg:grid-cols-[1fr_1.6fr]" aria-labelledby="map">
      <div>
        <h2 id="map" className="text-3xl font-extrabold sm:text-5xl">{t('landing.map.title')}</h2>
        <p className="mt-4 text-lg text-muted">{t('landing.map.text')}</p>
        <Button asChild variant="secondary" size="lg" className="mt-7"><Link to="/map">{t('landing.map.open')}</Link></Button>
      </div>
      <div ref={ref} className="h-[26rem] overflow-hidden rounded-card border border-line shadow-float">
        {near ? <Suspense fallback={<Skeleton className="size-full" />}><MapView markers={markers} zoom={4} label={t('nav.map')} /></Suspense> : <Skeleton className="size-full" />}
      </div>
    </section>
  );
}
