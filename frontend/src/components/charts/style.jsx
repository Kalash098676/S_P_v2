/** One look for every chart: colours, axes, gridlines and tooltip. */
import { useTranslation } from 'react-i18next';
import { formatNumber } from '@/lib/utils.js';

export const COLORS = { main: 'var(--c-primary)', veg: 'var(--c-chart-1)', egg: 'var(--c-chart-2)', nonveg: 'var(--c-chart-3)' };
export const tick = { fill: 'var(--c-muted)', fontSize: 12 };
export const xAxis = { tick, tickLine: false, axisLine: false, minTickGap: 28, tickMargin: 8 };
export const yAxis = { tick, tickLine: false, axisLine: false, allowDecimals: false, width: 44 };
export const grid = { vertical: false, stroke: 'var(--c-line)', strokeDasharray: '4 6' };
export const loc = (lang) => (lang === 'hi' ? 'hi-IN' : 'en-IN');
export const shortDay = (day, lang) => new Date(`${day}T12:00:00`).toLocaleDateString(loc(lang), { day: 'numeric', month: 'short' });

export function ChartTip({ active, payload, title, unit }) {
  const { i18n } = useTranslation();
  if (!active || !payload?.length) return null;
  const [p] = payload;
  return (
    <div className="chart-tip rounded-control border border-line bg-surface px-3 py-2 text-sm shadow-float">
      <p className="text-muted">{title(p.payload)}</p>
      <p className="tabular font-bold">{formatNumber(p.value, i18n.resolvedLanguage)} {unit}</p>
    </div>
  );
}

/** The same numbers as text, for screen readers and anyone who prefers a table. */
export function ChartTable({ head, rows }) {
  const { t, i18n } = useTranslation();
  return (
    <details className="mt-3 text-sm print:hidden">
      <summary className="py-1 font-medium text-muted">{t('dash.table')}</summary>
      <table className="mt-2 w-full max-w-sm">
        <thead><tr className="text-left text-muted">{head.map((h, i) => <th key={h} scope="col" className={i ? 'text-right font-medium' : 'py-1 font-medium'}>{h}</th>)}</tr></thead>
        <tbody>{rows.map(([label, ...v]) => <tr key={label} className="border-t border-line"><td className="py-1">{label}</td>{v.map((x, i) => <td key={i} className="tabular text-right">{formatNumber(x, i18n.resolvedLanguage)}</td>)}</tr>)}</tbody>
      </table>
    </details>
  );
}
