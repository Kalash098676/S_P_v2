import { memo, useId } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useTranslation } from 'react-i18next';
import { useStill } from '@/hooks/useStill.js';
import { ChartTable, ChartTip, COLORS, grid, shortDay, xAxis, yAxis } from './style.jsx';

/** Meals per day. spark: only the line, for a small space. */
function MealsArea({ data, spark = false }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage;
  const still = useStill();
  const id = `fill-${useId().replace(/\W/g, '')}`;
  const day = (d) => shortDay(d, lang);
  return (
    <>
      <div className={spark ? 'h-full' : 'h-60'} aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: spark ? 72 : 240 }}>
          <AreaChart data={data} margin={spark ? { top: 6, right: 4, left: 4, bottom: 2 } : { top: 8, right: 8, left: -8, bottom: 0 }} accessibilityLayer={false}>
            <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={COLORS.main} stopOpacity={0.32} /><stop offset="100%" stopColor={COLORS.main} stopOpacity={0.02} /></linearGradient></defs>
            {!spark && <CartesianGrid {...grid} />}
            <XAxis dataKey="day" hide={spark} tickFormatter={day} {...xAxis} />
            <YAxis hide={spark} {...yAxis} />
            <Tooltip cursor={{ stroke: 'var(--c-muted)', strokeDasharray: '3 4' }} animationDuration={180} isAnimationActive={!still} content={<ChartTip title={(p) => day(p.day)} unit={t('chart.meals')} />} />
            <Area type="monotone" dataKey="meals" stroke={COLORS.main} strokeWidth={2} fill={`url(#${id})`} dot={false} activeDot={{ r: 5, stroke: 'var(--c-surface)', strokeWidth: 2 }} isAnimationActive={!still} animationDuration={900} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      {!spark && <ChartTable head={[t('dash.day'), t('dash.meals')]} rows={data.map((d) => [day(d.day), d.meals])} />}
    </>
  );
}

/** Only drawn again for new numbers, so the line does not restart when the page around it changes. */
export default memo(MealsArea);
