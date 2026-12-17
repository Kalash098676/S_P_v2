import { lazy, Suspense, useState } from 'react';
import { preconnect } from 'react-dom';
import { useQuery } from '@tanstack/react-query';
import { HandHeart, Refrigerator, Soup } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Skeleton } from '@/components/ui/card.jsx';
import { ErrorState } from '@/components/ui/states.jsx';
import { PageTitle } from '@/components/layout/PageTitle.jsx';
import { api } from '@/lib/api.js';
import { CARTO_KEY } from '@/lib/config.js';
import { useSlow } from '@/hooks/useSlow.js';
import { publicQuery, publicRequest } from '@/lib/publicQuery.js';
import { cn, formatNumber } from '@/lib/utils.js';

const MapView = lazy(() => import('@/components/map/MapView.jsx'));
const LAYERS = { donations: [Soup, '#f5a623'], ngos: [HandHeart, '#12703f'], fridges: [Refrigerator, '#2374b8'] };
const EMPTY = { donations: [], ngos: [], fridges: [] };

export default function LiveMap() {
  preconnect(CARTO_KEY ? 'https://a.basemaps.cartocdn.com' : 'https://tile.openstreetmap.org');
  const { t, i18n } = useTranslation();
  const [on, setOn] = useState({ donations: true, ngos: true, fridges: true });
  const [goal, setGoal] = useState(null);
  const q = useQuery({ queryKey: ['public-map'], queryFn: () => api.get('/public/map', publicRequest), ...publicQuery, refetchInterval: 30_000 });
  const ready = q.data !== undefined;
  const slow = useSlow(!ready, 4000);
  const d = q.data ?? EMPTY; // the map shows at once, markers follow
  const info = (x) => `${t('donation.servings', { count: x.servings })}, ${t(`donation.food.${x.foodType}`)}`;

  const markers = [
    ...(on.ngos ? d.ngos.map((n, i) => ({ id: i, kind: 'ngo', ...n, label: n.name, popup: <><strong>{n.name}</strong><br />{n.city}</> })) : []),
    ...(on.fridges ? d.fridges.map((f, i) => ({ id: i, kind: 'fridge', ...f, label: f.name, popup: <><strong>{f.name}</strong><br />{f.address}<br />{t(`places.fridges.status.${f.status}`)}</> })) : []),
    ...(on.donations ? d.donations.map((x, i) => ({ id: i, kind: x.urgent ? 'urgent' : 'donation', ...x, label: info(x), popup: <><strong>{info(x)}</strong><br />{t(`donation.status.${x.status}`)}</> })) : []),
  ];
  const cities = [...new Map(d.ngos.map((n) => [n.city, n])).values()].filter((n) => n.city).slice(0, 8);

  return (
    <div className="container-page grid gap-5 pt-10">
      <PageTitle title={t('map.title')}>{t('map.text')}</PageTitle>
      {!ready && q.isError ? <ErrorState error={q.error} onRetry={q.refetch} /> : (
        <>
          <div role="group" aria-label={t('map.show')} className="flex flex-wrap gap-2">
            {Object.entries(LAYERS).map(([k, [Icon, color]]) => (
              <button key={k} type="button" aria-pressed={on[k]} onClick={() => setOn({ ...on, [k]: !on[k] })} className={cn('flex min-h-11 items-center gap-2 rounded-full border px-4 font-semibold transition-[background-color,opacity,transform] active:scale-95', on[k] ? 'border-line bg-surface shadow-card' : 'border-dashed border-line text-muted')}>
                <span aria-hidden="true" className="size-3 rounded-full" style={{ background: color, opacity: on[k] ? 1 : 0.3 }} /><Icon className="size-4.5" />{t(`map.${k}`)}{ready ? d[k].length > 0 && <span className="tabular text-muted">{formatNumber(d[k].length, i18n.resolvedLanguage)}</span> : !slow && <Skeleton className="h-4 w-5" />}
              </button>
            ))}
          </div>
          <div className="isolate h-[66dvh] min-h-96 overflow-hidden rounded-card border border-line shadow-card"><Suspense fallback={<Skeleton className="size-full" />}><MapView markers={markers} label={t('map.title')} scrollWheel goal={goal} /></Suspense></div>
          {cities.length > 1 && (
            <div role="group" aria-label={t('map.cities')} className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto px-1">
              {[{ city: t('map.india') }, ...cities].map((c) => <button key={c.city} type="button" aria-pressed={goal?.city === c.city} onClick={() => setGoal(c)} className="min-h-11 shrink-0 rounded-control px-3 text-sm font-semibold text-primary transition-colors hover:bg-soft aria-pressed:bg-soft">{c.city}</button>)}
            </div>
          )}
          {!ready && (slow || q.failureCount > 0) && <p role="status" className="text-sm text-muted">{t('common.connecting')}</p>}
          {ready && !d.donations.length && <p className="rounded-control bg-soft p-3 text-sm">{t('map.empty')}</p>}
          {(d.donations.length > 0 || d.ngos.length > 0 || d.fridges.length > 0) && (
            <details className="text-sm"><summary className="py-1 font-medium text-muted">{t('map.list')}</summary>
              <div className="mt-3 grid gap-6 md:grid-cols-3">
                {d.donations.length > 0 && <div><h2 className="mb-2 font-bold">{t('map.donations')}</h2><ul className="grid gap-1.5">{d.donations.map((x, i) => <li key={i}>{info(x)}: {t(x.urgent ? 'map.urgent' : `donation.status.${x.status}`)}</li>)}</ul></div>}
                {d.ngos.length > 0 && <div><h2 className="mb-2 font-bold">{t('map.ngos')}</h2><ul className="grid gap-1.5">{d.ngos.map((x, i) => <li key={i}>{x.name}, {x.city}</li>)}</ul></div>}
                {d.fridges.length > 0 && <div><h2 className="mb-2 font-bold">{t('map.fridges')}</h2><ul className="grid gap-1.5">{d.fridges.map((x, i) => <li key={i}>{x.name}, {x.address}: {t(`places.fridges.status.${x.status}`)}</li>)}</ul></div>}
              </div>
            </details>
          )}
        </>
      )}
    </div>
  );
}
