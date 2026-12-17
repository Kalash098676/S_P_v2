import { lazy, Suspense, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Card, Skeleton } from '@/components/ui/card.jsx';
import { Select } from '@/components/ui/form.jsx';
import { QueryState } from '@/components/ui/states.jsx';
import { PageTitle } from '@/components/layout/PageTitle.jsx';
import { useAuth } from '@/features/auth/AuthContext.jsx';
import { api } from '@/lib/api.js';
import { formatNumber } from '@/lib/utils.js';

const HeatLayer = lazy(() => import('@/components/map/HeatMap.jsx'));
const DailyBars = lazy(() => import('@/components/charts/DailyBars.jsx'));
const Key = ({ color, children }) => <li className="flex items-center gap-2"><span aria-hidden="true" className="size-4 rounded-[4px]" style={{ background: color }} />{children}</li>;

export default function Heatmap() {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage;
  const { user } = useAuth();
  const [band, setBand] = useState('all');
  const q = useQuery({ queryKey: ['heatmap', band], queryFn: () => api.get(`/insights/heatmap?band=${band}`), placeholderData: keepPreviousData });
  const name = (c) => `${c.lat}°N, ${c.lng}°E`;
  return (
    <div className="mx-auto grid max-w-6xl gap-5">
      <PageTitle title={t('map.heat.title')}>{t('map.heat.text', { n: 30 })}</PageTitle>
      <Select label={t('map.heat.band')} value={band} onChange={(e) => setBand(e.target.value)} className="max-w-xs">{['all', 'morning', 'lunch', 'evening', 'night'].map((b) => <option key={b} value={b}>{t(`map.heat.${b}`)}</option>)}</Select>
      <QueryState query={q} skeleton={<Skeleton className="h-96" />}>
        {(d) => (
          <>
            <Card className="grid gap-4">
              <ul className="flex flex-wrap gap-x-6 gap-y-1.5 text-sm"><Key color="var(--c-need)">{t('map.heat.need')}</Key><Key color="var(--c-even)">{t('map.heat.balanced')}</Key><Key color="var(--c-spare)">{t('map.heat.surplus')}</Key></ul>
              <div className="isolate h-[28rem] overflow-hidden rounded-control"><Suspense fallback={<Skeleton className="size-full" />}><HeatLayer data={d} center={user.location} /></Suspense></div>
              <details className="text-sm"><summary className="py-1 font-medium text-muted">{t('dash.table')}</summary>
                <table className="mt-2 w-full"><thead><tr className="text-left text-muted">{['area', 'demand', 'supply'].map((h, i) => <th key={h} scope="col" className={`py-1 font-medium ${i ? 'text-right' : ''}`}>{t(`map.heat.${h}`)}</th>)}</tr></thead>
                  <tbody>{[...d.cells].sort((a, b) => b.gap - a.gap).map((c) => <tr key={name(c)} className="border-t border-line"><td className="py-1.5">{name(c)}</td><td className="tabular text-right">{formatNumber(c.demand, lang)}</td><td className="tabular text-right">{formatNumber(c.supply, lang)}</td></tr>)}</tbody></table>
              </details>
              <p className="text-sm text-muted">{t('map.heat.method')}</p>
            </Card>
            <Card><h2 className="mb-5 text-lg font-bold">{t('map.heat.hours')}</h2><Suspense fallback={<Skeleton className="h-56" />}><DailyBars data={d.hours.map((h) => ({ day: h.hour, meals: h.servings }))} label={(h) => `${h}:00`} head={t('map.heat.hour')} /></Suspense></Card>
          </>
        )}
      </QueryState>
    </div>
  );
}
