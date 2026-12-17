import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { useTranslation } from 'react-i18next';
import { useStill } from '@/hooks/useStill.js';
import { formatNumber } from '@/lib/utils.js';
import { ChartTip, COLORS } from './style.jsx';

/** Share of meals by kind of food. The list beside it carries the same numbers. */
export default function FoodDonut({ data }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage;
  const still = useStill();
  const total = data.reduce((n, d) => n + d.meals, 0);
  const name = (d) => t(`donation.food.${d.type}`);
  return (
    <div className="grid justify-items-center gap-5">
      <div className="relative size-48" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 192, height: 192 }}>
          <PieChart accessibilityLayer={false}>
            <Tooltip isAnimationActive={!still} animationDuration={180} wrapperStyle={{ zIndex: 2 }} content={<ChartTip title={name} unit={t('chart.meals')} />} />
            <Pie data={data} dataKey="meals" innerRadius="66%" outerRadius="100%" paddingAngle={data.length > 1 ? 2 : 0} cornerRadius={5} startAngle={90} endAngle={-270} stroke={data.length > 1 ? 'var(--c-surface)' : 'none'} strokeWidth={2} isAnimationActive={!still} animationDuration={900}>
              {data.map((d) => <Cell key={d.type} fill={COLORS[d.type]} />)}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-content-center text-center"><span className="tabular font-display text-2xl font-extrabold">{formatNumber(total, lang)}</span><span className="text-sm text-muted">{t('chart.meals')}</span></div>
      </div>
      <ul className="grid w-full gap-1.5 text-sm">
        {data.map((d) => (
          <li key={d.type} className="flex items-center gap-2.5">
            <span aria-hidden="true" className="size-3 rounded-full" style={{ background: COLORS[d.type] }} /><span className="flex-1">{name(d)}</span>
            <span className="tabular font-semibold">{formatNumber((d.meals / total) * 100, lang)}%</span><span className="tabular w-24 text-right print:w-auto text-muted">{formatNumber(d.meals, lang)} {t('chart.meals')}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
