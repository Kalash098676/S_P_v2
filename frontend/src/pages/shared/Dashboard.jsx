import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ShieldAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { QueryState } from '@/components/ui/states.jsx';
import { PageTitle } from '@/components/layout/PageTitle.jsx';
import { useAuth } from '@/features/auth/AuthContext.jsx';
import { DashboardSkeleton, DashboardView, DonorHero } from '@/features/dashboard/DashboardView.jsx';
import { AvailabilityCard } from '@/features/donations/AvailabilityCard.jsx';
import { ForecastCard } from '@/features/donations/ForecastCard.jsx';
import { api } from '@/lib/api.js';

function VerifyBanner() {
  const { t } = useTranslation();
  const { user } = useAuth();
  if (!['ngo', 'volunteer'].includes(user.role) || user.verificationStatus === 'approved') return null;
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-card bg-accent-soft p-5 text-accent-ink">
      <ShieldAlert className="size-7 shrink-0" />
      <div className="min-w-52 flex-1"><p className="font-bold">{t('verify.banner')}</p><p className="text-sm">{t(`verify.${user.verificationStatus}`)}</p></div>
      <Button asChild variant="accent"><Link to="/app/verification">{t('verify.open')}</Link></Button>
    </div>
  );
}

export default function Dashboard() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const q = useQuery({ queryKey: ['dashboard'], queryFn: () => api.get('/dashboard') });
  const ready = !['ngo', 'volunteer'].includes(user.role) || user.verificationStatus === 'approved';
  return (
    <div className="mx-auto grid max-w-6xl gap-6">
      <PageTitle title={t('app.hello', { name: user.ngo?.orgName ?? user.name.split(' ')[0] })} />
      <VerifyBanner />
      {user.role === 'donor' && <><DonorHero /><ForecastCard /></>}
      {user.role === 'volunteer' && ready && <AvailabilityCard />}
      <QueryState query={q} skeleton={<DashboardSkeleton />}>{(d) => <DashboardView d={d} role={user.role} ready={ready} />}</QueryState>
    </div>
  );
}
