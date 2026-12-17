import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useTranslation } from 'react-i18next';
import { useStill } from '@/hooks/useStill.js';
import { ChartTable, ChartTip, COLORS, grid, shortDay, xAxis, yAxis } from './style.jsx';

/** One series, so one colour and no legend. The table carries the same data. */
export default function DailyBars({ data, label, head }) {
  const { t, i18n } = useTranslation();
  const still = useStill();
  const fmt = label ?? ((d) => shortDay(d, i18n.resolvedLanguage));
  return (
    <div>
      <div className="h-60" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 240 }}>
          <BarChart data={data} margin={{ top: 8, right: 0, left: -8, bottom: 0 }} barCategoryGap="28%" accessibilityLayer={false}>
            <CartesianGrid {...grid} />
            <XAxis dataKey="day" tickFormatter={fmt} {...xAxis} />
            <YAxis {...yAxis} />
            <Tooltip cursor={{ fill: 'var(--c-raised)' }} animationDuration={180} isAnimationActive={!still} content={<ChartTip title={(p) => fmt(p.day)} unit={t('chart.meals')} />} />
            <Bar dataKey="meals" fill={COLORS.main} radius={[5, 5, 0, 0]} maxBarSize={26} isAnimationActive={!still} animationDuration={700} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ChartTable head={[head ?? t('dash.day'), t('dash.meals')]} rows={data.map((d) => [fmt(d.day), d.meals])} />
    </div>
  );
}
