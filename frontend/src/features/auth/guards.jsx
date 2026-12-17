import { Navigate, Outlet, useLocation } from 'react-router';
import { ErrorState } from '@/components/ui/states.jsx';
import { Skeleton } from '@/components/ui/card.jsx';
import { useAuth } from './AuthContext.jsx';

const Wait = () => <div className="mx-auto grid max-w-5xl gap-4 p-6 pt-20"><Skeleton className="h-10 w-56" /><Skeleton className="h-44" /><Skeleton className="h-44" /></div>;

export function RequireAuth() {
  const { status, error, refresh } = useAuth();
  const { pathname, search } = useLocation();
  if (status === 'loading') return <Wait />;
  if (status === 'error') return <div className="mx-auto max-w-lg p-6 pt-24"><ErrorState error={error} onRetry={refresh} /></div>;
  if (status === 'out') return <Navigate to="/login" replace state={{ from: pathname + search }} />;
  return <Outlet />;
}

export function GuestOnly() {
  const { status } = useAuth();
  const { state } = useLocation();
  return status === 'in' ? <Navigate to={state?.from ?? '/app'} replace /> : <Outlet />;
}

export function RequireRole({ roles }) {
  const { user } = useAuth();
  return roles.includes(user.role) ? <Outlet /> : <Navigate to="/app" replace />;
}
