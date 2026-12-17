import { lazy, Suspense } from 'react';
import { Link } from 'react-router';
import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ShieldAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { RescueScene } from '@/features/landing/RescueRide.jsx';
import { Card, Skeleton } from '@/components/ui/card.jsx';
import { QueryState } from '@/components/ui/states.jsx';
import { HBars } from '@/components/charts/HBars.jsx';
import { StatTile } from '@/components/charts/StatTile.jsx';
import { PageTitle } from '@/components/layout/PageTitle.jsx';
import { stagger } from '@/components/motion/index.jsx';
import { useAuth } from '@/features/auth/AuthContext.jsx';
import { AvailabilityCard } from '@/features/donations/AvailabilityCard.jsx';
import { DonationCard } from '@/features/donations/DonationCard.jsx';
import { ForecastCard } from '@/features/donations/ForecastCard.jsx';
import { OfferList } from '@/features/donations/OfferList.jsx';
import { api } from '@/lib/api.js';

const DailyBars = lazy(() => import('@/components/charts/DailyBars.jsx'));
const Tiles = ({ children }) => <motion.ul variants={stagger} initial="hidden" animate="show" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">{children}</motion.ul>;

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

function DonorHero() {
  const { t } = useTranslation();
  return (
    <div className="relative isolate overflow-hidden rounded-card bg-band p-6 text-band-ink sm:p-8">
      <div aria-hidden="true" className="absolute inset-y-0 right-0 -z-10 hidden w-72 [mask-image:linear-gradient(to_right,transparent,#000_45%)] md:block"><RescueScene still /></div>
      <h2 className="text-2xl font-bold">{t('dash.donorCta')}</h2><p className="mt-1 max-w-sm text-band-muted">{t('dash.donorText')}</p>
      <Button asChild variant="accent" size="lg" className="mt-5"><Link to="/app/donate">{t('donation.form.title')}<ArrowRight /></Link></Button>
    </div>
  );
}

function AdminPanels({ a, activeCount }) {
  const { t } = useTranslation();
  const people = Object.values(a.users).reduce((s, n) => s + n, 0);
  const order = ['posted', 'matched', 'accepted', 'volunteer_assigned', 'picked_up', 'delivered', 'completed', 'expired', 'cancelled'];
  return (
    <>
      <Tiles>
        <StatTile label={t('admin.pending')} value={a.pendingVerifications} alert={a.pendingVerifications > 0} to="/app/admin/verifications" />
        <StatTile label={t('admin.complaints')} value={a.openComplaints} alert={a.openComplaints > 0} to="/app/admin/complaints" />
        <StatTile label={t('admin.activeNow')} value={activeCount} to="/app/donations" />
        <StatTile label={t('admin.people')} value={people} to="/app/admin/users" />
      </Tiles>
      <div className="grid gap-5 xl:grid-cols-2">
        <Card className="grid content-start gap-5"><h2 className="text-lg font-bold">{t('admin.byStatus')}</h2><HBars rows={order.map((s) => ({ label: t(`donation.step.${s}`), value: a.byStatus.find((x) => x.status === s)?.count ?? 0 })).filter((r) => r.value)} /></Card>
        <Card className="grid content-start gap-5"><h2 className="text-lg font-bold">{t('admin.byCity')}</h2><HBars rows={a.cities.map((c) => ({ label: c.city, value: c.meals }))} /></Card>
      </div>
    </>
  );
}

export default function Dashboard() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const q = useQuery({ queryKey: ['dashboard'], queryFn: () => api.get('/dashboard') });
  const ready = user.verificationStatus === 'approved';
  return (
    <div className="mx-auto grid max-w-6xl gap-5">
      <PageTitle title={t('app.hello', { name: user.ngo?.orgName ?? user.name.split(' ')[0] })} />
      <VerifyBanner />
      {user.role === 'donor' && <><DonorHero /><ForecastCard /></>}
      {user.role === 'volunteer' && ready && <AvailabilityCard />}
      <QueryState query={q} skeleton={<div className="grid gap-5"><div className="grid grid-cols-2 gap-4 xl:grid-cols-4">{[1, 2, 3, 4].map((n) => <Skeleton key={n} className="h-28" />)}</div><Skeleton className="h-72" /></div>}>
        {(d) => (
          <>
            {['ngo', 'volunteer'].includes(user.role) && ready && d.offers > 0 && <section aria-labelledby="dash-offers"><h2 id="dash-offers" className="mb-3 text-lg font-bold">{t('offers.title')}</h2><OfferList /></section>}
            {d.active.length > 0 && user.role !== 'admin' && (
              <section aria-labelledby="dash-active">
                <div className="mb-3 flex items-center justify-between"><h2 id="dash-active" className="text-lg font-bold">{t('dash.active')}</h2><Button asChild variant="ghost" size="sm"><Link to={user.role === 'volunteer' ? '/app/task' : '/app/donations'}>{t('dash.seeAll')}</Link></Button></div>
                <motion.ul variants={stagger} initial="hidden" animate="show" className="grid gap-4 xl:grid-cols-2">{d.active.map((x) => <DonationCard key={x.id} d={x} />)}</motion.ul>
              </section>
            )}
            {d.admin && <AdminPanels a={d.admin} activeCount={d.activeCount} />}
            <section aria-labelledby="dash-month"><h2 id="dash-month" className="mb-3 text-lg font-bold">{t('dash.month')}</h2>
              <Tiles>
                <StatTile label={t('dash.meals')} value={d.month.meals} />
                <StatTile label={t('dash.kg')} value={d.month.kg} digits={1} />
                <StatTile label={t('dash.co2')} value={d.month.co2eKg} digits={1} />
                {d.capacity ? <StatTile label={t('dash.capacity')} value={d.capacity.left} note={t('dash.ofDaily', { n: d.capacity.daily })} to="/app/settings" /> : user.role === 'admin' ? <StatTile label={t('dash.rescues')} value={d.month.rescues} /> : <StatTile label={t('dash.trust')} value={d.trustScore} to="/app/trust" />}
              </Tiles>
            </section>
            <Card><h2 className="mb-5 text-lg font-bold">{t('dash.daily')}</h2>
              {d.series.some((x) => x.meals) ? <Suspense fallback={<Skeleton className="h-56" />}><DailyBars data={d.series} /></Suspense> : <p className="py-10 text-center text-muted">{t('dash.noData')}</p>}
            </Card>
          </>
        )}
      </QueryState>
    </div>
  );
}
