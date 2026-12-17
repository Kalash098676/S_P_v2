import { Link, useSearchParams } from 'react-router';
import { motion } from 'framer-motion';
import { Bike, Download, Droplets, FileDown, HandPlatter, HeartHandshake, Leaf, Route, Scale, UtensilsCrossed } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { StatTile } from '@/components/charts/StatTile.jsx';
import { Logo } from '@/components/layout/Logo.jsx';
import { useDocumentTitle } from '@/components/layout/PageTitle.jsx';
import { stagger } from '@/components/motion/index.jsx';
import { Button } from '@/components/ui/button.jsx';
import { Skeleton } from '@/components/ui/card.jsx';
import { EmptyState } from '@/components/ui/empty.jsx';
import { Select } from '@/components/ui/form.jsx';
import { ErrorState } from '@/components/ui/states.jsx';
import { Highlights, ImpactCharts } from '@/features/report/ImpactCharts.jsx';
import { useReport } from '@/features/report/useReport.js';
import { useSlow } from '@/hooks/useSlow.js';
import { DEMO_MODE } from '@/lib/config.js';
import { reportRows, toCsv } from '@/lib/csv.js';
import { saveBlob } from '@/lib/download.js';
import { formatDate, formatMonth } from '@/lib/format.js';

const KPIS = [['meals', UtensilsCrossed], ['rescues', Route], ['kg', Scale, 1], ['co2eKg', Leaf, 1], ['waterL', Droplets], ['donors', HandPlatter], ['ngos', HeartHandshake], ['volunteers', Bike]];

export default function ImpactReport() {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage;
  useDocumentTitle(t('report.title'));
  const [params, setParams] = useSearchParams();
  const asked = /^20\d{2}-(0[1-9]|1[0-2])$/.test(params.get('month')) ? params.get('month') : '';
  const q = useReport(asked);
  const r = q.data;
  const slow = useSlow(!r, 8000);
  const month = r?.month ?? asked;
  const months = r?.months ?? (month ? [month] : []);
  const full = r?.totals.meals > 0;
  const csv = () => saveBlob(new Blob([toCsv(reportRows(r))], { type: 'text/csv;charset=utf-8' }), `shareplate-impact-${r.month}.csv`);
  const body = () => {
    if (q.isError && q.error.status >= 400) return <ErrorState error={q.error} onRetry={q.refetch} />;
    if (!r && (slow || q.isError)) return <EmptyState title={t('common.stillConnecting')} action={<Button variant="secondary" onClick={() => q.refetch()}>{t('common.retry')}</Button>}>{t('report.waiting')}</EmptyState>;
    if (r && !full) return <EmptyState title={t('report.emptyTitle')} action={<Button asChild variant="accent"><Link to="/register?role=donor">{t('landing.hero.donate')}</Link></Button>}>{t('report.emptyMonth')}</EmptyState>;
    return (
      <>
        <section aria-label={t('report.totals')}>
          <motion.ul key={month} variants={stagger} initial="hidden" animate="show" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 print:grid-cols-4 print:gap-2">
            {r ? KPIS.filter(([k]) => r.totals[k] > 0).map(([k, Icon, digits]) => <StatTile key={k} icon={Icon} label={t(`report.kpi.${k}`)} value={r.totals[k]} digits={digits} change={r.change[k]} />) : KPIS.map(([k]) => <li key={k}><Skeleton className="h-28 rounded-card" /></li>)}
          </motion.ul>
          <p className="mt-3 text-sm text-muted">{t(r && !r.running ? 'report.comparedFull' : 'chart.compared')} {t('impact.note')}</p>
        </section>
        {/* All charts are drawn at once, so printing never catches an empty one. */}
        <ImpactCharts key={`c${month}`} report={r} eager />
        <Highlights key={`h${month}`} report={r} eager />
        {DEMO_MODE && <p className="hidden text-sm text-muted print:block">{t('common.sample')}</p>}
      </>
    );
  };
  return (
    <>
      <section className="relative -mt-19 overflow-hidden pt-19 print:mt-0 print:pt-0">
        <div className="aurora aurora-fade grain print:hidden"><i /><i /><i /></div>
        <div className="container-page pt-10 pb-8 sm:pt-14 print:pt-0 print:pb-4">
          <div className="mb-4 hidden items-center justify-between print:flex"><Logo /><span className="text-sm text-muted">{formatDate(new Date(), lang)}</span></div>
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
            <div className="min-w-0"><p className="min-h-7 font-display text-lg font-bold text-primary sm:text-xl">{month && formatMonth(month, lang)}</p>
              <h1 className="text-3xl font-extrabold sm:text-5xl print:text-3xl">{t('report.title')}</h1>
              <p className="mt-2 max-w-xl text-muted sm:text-lg print:max-w-none print:text-sm">{t('report.text')}</p></div>
            <div className="no-print grid w-full grid-cols-1 items-end gap-3 min-[26rem]:grid-cols-2 sm:flex sm:w-auto">
              <Select className="min-[26rem]:col-span-2 sm:w-52" label={t('report.pick')} value={month} disabled={!months.length} onChange={(e) => setParams(e.target.value === months[0] ? {} : { month: e.target.value }, { replace: true, preventScrollReset: true })}>
                {(months.includes(month) ? months : [month, ...months]).map((m) => <option key={m} value={m}>{m && formatMonth(m, lang)}</option>)}
              </Select>
              <Button className="h-12 px-4" disabled={!full} onClick={() => window.print()}><FileDown />{t('report.pdf')}</Button>
              <Button className="h-12 px-4" variant="outline" disabled={!full} onClick={csv}><Download />{t('report.csv')}</Button>
            </div>
          </div>
        </div>
      </section>
      <div className="container-page grid gap-5 sm:gap-6">{body()}</div>
    </>
  );
}
