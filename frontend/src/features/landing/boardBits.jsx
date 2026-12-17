import { useTranslation } from 'react-i18next';
import { Medal } from '@/features/impact/Medal.jsx';
import { cn } from '@/lib/utils.js';

/** "Full Thali Trust (Demo)" becomes "FT". */
export const initials = (name) => name.replace(/\(.*?\)/g, '').trim().split(/\s+/).slice(0, 2).map((w) => [...w][0] ?? '').join('').toUpperCase();

export const Avatar = ({ name, className }) => (
  <span aria-hidden="true" className={cn('grid size-11 shrink-0 place-items-center rounded-full bg-soft font-display text-sm font-bold text-primary', className)}>{initials(name)}</span>
);

/** The hardest badges someone has earned. */
export function Earned({ ids = [], max = 3, className }) {
  const { t } = useTranslation();
  if (!ids.length) return null;
  const names = ids.map((id) => t(`impact.badge.${id}`)).join(', ');
  return (
    <span role="img" aria-label={`${t('impact.badges')}: ${names}`} title={names} className={cn('flex items-center', className)}>
      {ids.slice(-max).map((id) => <Medal key={id} id={id} className="size-6 not-first:-ml-1.5 sm:size-7" />)}
      {ids.length > max && <span className="ml-1 text-xs font-semibold text-muted">+{ids.length - max}</span>}
    </span>
  );
}

/** Places won or lost since last week. plain: in the colour of the text around it. */
export function RankChange({ row, plain, className }) {
  const { t } = useTranslation();
  if (row.isNew) return <span title={t('map.board.freshLong')} className={cn('rounded-full px-2 text-xs leading-5 font-bold', plain ? 'border border-current/40' : 'bg-soft text-primary', className)}>{t('map.board.fresh')}</span>;
  if (!row.change) return null;
  const up = row.change > 0;
  const text = t(`map.board.${up ? 'up' : 'down'}`, { count: Math.abs(row.change) });
  return (
    <span title={text} className={cn('inline-flex items-center gap-1 text-xs font-bold', !plain && (up ? 'text-primary' : 'text-danger'), className)}>
      <span aria-hidden="true">{up ? '▲' : '▼'} {Math.abs(row.change)}</span><span className="sr-only">{text}</span>
    </span>
  );
}
