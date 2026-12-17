import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useReducedMotion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { formatNumber } from '@/lib/utils.js';

const short = (day, lang) => new Date(`${day}T12:00:00`).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short' });

function Tip({ active, payload, lang, unit, fmt }) {
  if (!active || !payload?.length) return null;
  const { day, meals } = payload[0].payload;
  return <div className="rounded-control border border-line bg-surface px-3 py-2 text-sm shadow-float"><p className="text-muted">{fmt(day)}</p><p className="font-bold">{formatNumber(meals, lang)} {unit}</p></div>;
}

/** One series, so one colour and no legend. The table carries the same data. */
export default function DailyBars({ data, label, head }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage;
  const reduce = useReducedMotion();
  const fmt = label ?? ((d) => short(d, lang));
  const unit = t('dash.meals').toLowerCase();
  return (
    <div>
      <div className="h-56" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 0, left: -18, bottom: 0 }} barCategoryGap="28%" accessibilityLayer={false}>
            <CartesianGrid vertical={false} stroke="var(--c-line)" />
            <XAxis dataKey="day" tickFormatter={fmt} tick={{ fill: 'var(--c-muted)', fontSize: 12 }} tickLine={false} axisLine={{ stroke: 'var(--c-line)' }} minTickGap={24} />
            <YAxis allowDecimals={false} tick={{ fill: 'var(--c-muted)', fontSize: 12 }} tickLine={false} axisLine={false} />
            <Tooltip cursor={{ fill: 'var(--c-raised)' }} content={<Tip lang={lang} unit={unit} fmt={fmt} />} />
            <Bar dataKey="meals" fill="var(--c-primary)" radius={[4, 4, 0, 0]} maxBarSize={26} isAnimationActive={!reduce} animationDuration={700} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-3 text-sm"><summary className="py-1 font-medium text-muted">{t('dash.table')}</summary>
        <table className="mt-2 w-full max-w-sm"><thead><tr className="text-left text-muted"><th scope="col" className="py-1 font-medium">{head ?? t('dash.day')}</th><th scope="col" className="text-right font-medium">{t('dash.meals')}</th></tr></thead>
          <tbody>{data.map((d) => <tr key={d.day} className="border-t border-line"><td className="py-1">{fmt(d.day)}</td><td className="tabular text-right">{formatNumber(d.meals, lang)}</td></tr>)}</tbody></table>
      </details>
    </div>
  );
}
