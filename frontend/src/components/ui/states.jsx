import { Component } from 'react';
import { CloudOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import i18n from '@/locales/index.js';
import { errorText } from '@/lib/errors.js';
import { Button } from './button.jsx';
import { Skeleton } from './card.jsx';

export function ErrorState({ error, onRetry }) {
  const { t } = useTranslation();
  return (
    <div role="alert" className="grid justify-items-center gap-3 rounded-card border border-line bg-surface px-6 py-12 text-center">
      <CloudOff className="size-9 text-muted" />
      <h2 className="text-lg font-bold">{t('app.error.title')}</h2>
      <p className="max-w-sm text-muted">{errorText(error)}</p>
      {onRetry && <Button variant="secondary" onClick={onRetry}>{t('common.retry')}</Button>}
    </div>
  );
}

/** Skeleton while loading, error with retry, otherwise children(data). */
export function QueryState({ query, skeleton, children }) {
  if (query.data !== undefined) return children(query.data);
  if (query.isError) return <ErrorState error={query.error} onRetry={query.refetch} />;
  return (
    <>
      {query.failureCount > 0 && <p role="status" className="mb-3 text-sm text-muted">{i18n.t('common.connecting')}</p>}
      {skeleton ?? <div className="grid gap-3"><Skeleton className="h-28" /><Skeleton className="h-28" /><Skeleton className="h-28" /></div>}
    </>
  );
}

export class ErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(err) { console.error(err); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="grid min-h-dvh place-items-center p-6 text-center"><div>
        <p className="text-lg font-semibold">{i18n.t('app.error.crash')}</p>
        <Button className="mt-4" onClick={() => window.location.reload()}>{i18n.t('app.error.reload')}</Button>
      </div></div>
    );
  }
}
