import { useTranslation } from 'react-i18next';
import { cn, formatNumber } from '@/lib/utils.js';

/** Change in percent against the same days last month. Nothing is shown when there is nothing to compare with. */
export function Trend({ value, className }) {
  const { t, i18n } = useTranslation();
  if (value === null || value === undefined) return null;
  const n = formatNumber(Math.abs(value), i18n.resolvedLanguage);
  const dir = value > 0 ? 'up' : value < 0 ? 'down' : 'same';
  return (
    <span className={cn('inline-flex items-center gap-1 text-sm font-semibold', { up: 'text-primary', down: 'text-danger', same: 'text-muted' }[dir], className)}>
      {dir !== 'same' && <><span aria-hidden="true" className="text-[.7em]">{dir === 'up' ? '▲' : '▼'}</span><span aria-hidden="true" className="tabular">{n}%</span></>}
      <span className={dir === 'same' ? undefined : 'sr-only'}>{t(`chart.${dir}`, { n })}</span>
    </span>
  );
}
