import { Link } from 'react-router';
import { ArrowRight, ChartNoAxesCombined } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { Reveal } from '@/components/motion/index.jsx';
import { useSlow } from '@/hooks/useSlow.js';
import { formatMonth } from '@/lib/format.js';
import { Highlights, ImpactCharts } from './ImpactCharts.jsx';
import { useReport } from './useReport.js';

/** "Impact this month" on the home page. */
export function ImpactMonth() {
  const { t, i18n } = useTranslation();
  const { data: r, isError, error } = useReport();
  const slow = useSlow(!r, 8000);
  if (isError && error.status === 404) return null; // the server has no report yet
  const empty = r && !r.totals.meals;
  return (
    <section className="py-14 sm:py-20" aria-labelledby="impact-month">
      <div className="container-page">
        <Reveal className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div><h2 id="impact-month" className="text-2xl font-bold sm:text-4xl">{t('report.month')}</h2>
            <p className="mt-2 text-muted sm:text-lg">{r ? t('report.monthText', { month: formatMonth(r.month, i18n.resolvedLanguage) }) : t('report.monthTextPlain')}</p></div>
          <Button asChild variant="outline"><Link to="/impact-report">{t('report.full')}<ArrowRight /></Link></Button>
        </Reveal>
        {empty || (!r && (slow || isError)) ? (
          <div className="grid min-h-60 place-items-center rounded-card border border-dashed border-line p-8 text-center">
            <div className="grid justify-items-center gap-3"><span aria-hidden="true" className="grid size-14 place-items-center rounded-full bg-soft text-primary"><ChartNoAxesCombined className="size-7" /></span>
              <p className="max-w-sm text-muted">{t(empty ? 'report.emptyMonth' : 'report.waiting')}</p>
              {empty && <Button asChild variant="accent"><Link to="/register?role=donor">{t('landing.hero.donate')}</Link></Button>}</div>
          </div>
        ) : <div className="grid gap-4 sm:gap-5"><ImpactCharts report={r} /><Highlights report={r} /></div>}
      </div>
    </section>
  );
}
