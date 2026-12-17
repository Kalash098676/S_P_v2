import { useTranslation } from 'react-i18next';
import { Flame } from 'lucide-react';
import { Badge } from '@/components/ui/card.jsx';
import { useNow } from '@/hooks/useNow.js';
import { formatLeft, freshness } from '@/lib/format.js';
import { cn } from '@/lib/utils.js';

const TONE = { posted: 'amber', matched: 'amber', accepted: 'amber', volunteer_assigned: 'green', picked_up: 'green', delivered: 'amber', completed: 'green', expired: 'red', cancelled: 'neutral' };
export const FINISHED = ['delivered', 'completed', 'expired', 'cancelled'];

export function StatusBadge({ status }) {
  const { t } = useTranslation();
  return <Badge tone={TONE[status]}>{t(`donation.status.${status}`)}</Badge>;
}

/** The green dot, brown triangle and so on that Indian food labels use. */
export function FoodMark({ type, withLabel = true }) {
  const { t } = useTranslation();
  const color = { veg: '#0a8a3a', egg: '#c98a00', nonveg: '#a1362a' }[type];
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-medium">
      <svg viewBox="0 0 16 16" className="size-4 shrink-0 rounded-[3px] bg-white" aria-hidden="true">
        <rect x="1" y="1" width="14" height="14" rx="2" fill="none" stroke={color} strokeWidth="1.6" />
        {type === 'nonveg' ? <path d="M8 4.2l4 7.200H4z" fill={color} /> : <circle cx="8" cy="8" r="3.6" fill={color} />}
      </svg>
      <span className={withLabel ? '' : 'sr-only'}>{t(`donation.food.${type}`)}</span>
    </span>
  );
}

const COLORS = { green: 'text-primary', amber: 'text-accent', red: 'text-danger', over: 'text-muted' };

/** Circular countdown. Turns green, amber, then red as time runs out. */
export function FreshnessRing({ createdAt, expiresAt, size = 72, className }) {
  const { t, i18n } = useTranslation();
  const now = useNow(1000);
  const { left, ratio, level } = freshness(createdAt, expiresAt, now);
  const time = formatLeft(left, i18n.resolvedLanguage);
  const r = 30;
  const c = 2 * Math.PI * r;
  return (
    <div role="timer" aria-label={level === 'over' ? t('donation.fresh.over') : t('donation.fresh.label', { time })} className={cn('relative grid shrink-0 place-items-center', className)} style={{ width: size, height: size }}>
      <svg viewBox="0 0 72 72" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="36" cy="36" r={r} fill="none" stroke="var(--c-raised)" strokeWidth="6" />
        <circle cx="36" cy="36" r={r} fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - ratio)} className={cn('transition-[stroke-dashoffset,color] duration-1000 ease-linear', COLORS[level])} />
      </svg>
      <span aria-hidden="true" className="tabular relative max-w-[70%] text-center text-[.72rem] leading-tight font-bold">{level === 'over' ? '0' : time}</span>
    </div>
  );
}

export function UrgentBadge({ createdAt, expiresAt }) {
  const { t } = useTranslation();
  const now = useNow(30_000);
  return freshness(createdAt, expiresAt, now).level === 'red' ? <Badge tone="red"><Flame />{t('donation.fresh.urgent')}</Badge> : null;
}

export const Servings = ({ n }) => { const { t } = useTranslation(); return t('donation.servings', { count: n }); };
