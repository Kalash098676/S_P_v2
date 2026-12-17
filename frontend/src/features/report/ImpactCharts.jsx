import { motion } from 'framer-motion';
import { Building2, Clock3, Timer } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ChartCard, FoodDonut, MealsArea } from '@/components/charts/ChartCard.jsx';
import { HBars } from '@/components/charts/HBars.jsx';
import { NumberTicker, stagger, staggerItem } from '@/components/motion/index.jsx';
import { Skeleton } from '@/components/ui/card.jsx';
import { formatHour } from '@/lib/format.js';
import { formatNumber } from '@/lib/utils.js';

/** Fastest pickup, busiest hour and most active city. Only the ones we know. */
export function Highlights({ report, eager }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage;
  const h = report?.highlights;
  const cards = [
    ['fast', Timer, h?.fastestPickup && <><NumberTicker value={h.fastestPickup.minutes} /> {t('report.min')}</>, h?.fastestPickup?.city ? t('report.fastIn', { city: h.fastestPickup.city }) : t('report.fastText')],
    ['hour', Clock3, h?.busiestHour && formatHour(h.busiestHour.hour, lang), h?.busiestHour && t('report.hourText', { count: h.busiestHour.rescues })],
    ['city', Building2, h?.topCity?.city, h?.topCity && t('map.board.meals', { n: formatNumber(h.topCity.meals, lang) })],
  ].filter(([, , value]) => !report || value);
  return (
    <motion.ul variants={stagger} initial="hidden" animate={eager && 'show'} whileInView="show" viewport={{ once: true }} className="grid gap-4 sm:auto-cols-fr sm:grid-flow-col sm:gap-5">
      {cards.map(([k, Icon, value, note]) => (
        <motion.li key={k} variants={staggerItem} className="lift print-keep flex items-center gap-4 rounded-card border border-line bg-surface p-5 shadow-card sm:flex-col sm:items-start lg:flex-row lg:items-center print:flex-row print:items-center">
          <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-soft text-primary"><Icon className="size-6" /></span>
          <div className="min-w-0"><p className="text-sm text-muted">{t(`report.${k}`)}</p>
            {report ? <><p className="font-display text-xl font-extrabold break-words">{value}</p><p className="text-sm text-muted">{note}</p></> : <Skeleton className="mt-1 h-12 w-32" />}
          </div>
        </motion.li>
      ))}
    </motion.ul>
  );
}

/** The charts of one month. report is undefined while loading. eager: draw them all now, not on scroll. */
export function ImpactCharts({ report: r, eager }) {
  const { t } = useTranslation();
  const ready = Boolean(r);
  return (
    <div className="grid gap-4 sm:gap-5 lg:grid-cols-3 print:grid-cols-3">
      <ChartCard eager={eager} className="lg:col-span-2 print:col-span-2" title={t('report.daily')} ready={ready}><MealsArea data={r?.daily} /></ChartCard>
      <ChartCard eager={eager} title={t('report.food')} ready={ready} height="h-72"><FoodDonut data={r?.foodTypes} /></ChartCard>
      <ChartCard eager={eager} className="lg:col-span-3 print:col-span-3" title={t('report.cities')} ready={ready} height="h-48" empty={ready && !r.cities.length && t('report.noCities')}>
        <HBars eager={eager} rows={(r?.cities ?? []).slice(0, 8).map((c) => ({ label: c.city, value: c.rescues }))} />
      </ChartCard>
    </div>
  );
}
