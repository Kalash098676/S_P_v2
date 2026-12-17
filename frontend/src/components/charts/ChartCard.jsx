import { lazy, Suspense, useRef } from 'react';
import { useInView } from 'framer-motion';
import { Card, Skeleton } from '@/components/ui/card.jsx';
import { cn } from '@/lib/utils.js';

// The chart library is large, so it only loads where a chart is about to show.
export const MealsArea = lazy(() => import('./MealsArea.jsx'));
export const FoodDonut = lazy(() => import('./FoodDonut.jsx'));

/**
 * A titled card around one chart. The chart starts when the card scrolls into
 * view, with a placeholder of the same height before that and while loading.
 */
export function ChartCard({ title, note, ready = true, empty, eager, height = 'h-60', className, children }) {
  const ref = useRef(null);
  const seen = useInView(ref, { once: true, amount: 0.15 }) || eager;
  const wait = <Skeleton className={cn('w-full', height)} />;
  return (
    <Card ref={ref} className={cn('chart-card flex min-w-0 flex-col', className)}>
      <h3 className="text-lg font-bold">{title}</h3>
      {note && <p className="mt-0.5 text-sm text-muted">{note}</p>}
      <div className="mt-5 flex-1">
        {empty ? <p className={cn('grid place-items-center rounded-control bg-raised px-6 text-center text-muted', height)}>{empty}</p>
          : ready && seen ? <Suspense fallback={wait}>{children}</Suspense> : wait}
      </div>
    </Card>
  );
}
