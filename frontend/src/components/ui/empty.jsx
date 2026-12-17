import { lazy, Suspense } from 'react';

const Plate = lazy(() => import('@/components/motion/PlateLottie.jsx'));

export function EmptyState({ title, children, action }) {
  return (
    <div className="grid justify-items-center gap-2 rounded-card border border-dashed border-line px-6 py-12 text-center">
      <div aria-hidden="true" className="size-28"><Suspense fallback={null}><Plate /></Suspense></div>
      <h2 className="mt-2 text-lg font-bold">{title}</h2>
      {children && <p className="max-w-sm text-muted">{children}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
