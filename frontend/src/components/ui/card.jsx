import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils.js';

export const Card = ({ className, glass, ...p }) => (
  <div className={cn('rounded-card p-5 sm:p-6', glass ? 'glass shadow-float' : 'border border-line bg-surface shadow-card', className)} {...p} />
);

const badge = cva('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold [&_svg]:size-3.5', {
  variants: {
    tone: {
      neutral: 'bg-raised text-muted',
      green: 'bg-soft text-primary',
      amber: 'bg-accent-soft text-accent-ink',
      red: 'bg-danger-soft text-danger',
    },
  },
  defaultVariants: { tone: 'neutral' },
});
export const Badge = ({ className, tone, ...p }) => <span className={cn(badge({ tone }), className)} {...p} />;

export const Skeleton = ({ className }) => <div aria-hidden="true" className={cn('skeleton rounded-control', className)} />;
