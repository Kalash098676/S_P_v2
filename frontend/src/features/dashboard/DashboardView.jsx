import { Link } from 'react-router';
import { motion } from 'framer-motion';
import { ArrowRight, BadgeCheck, Ban, Bike, CircleCheck, Flag, HandPlatter, HeartHandshake, Inbox, Leaf, PackageCheck, PackageOpen, Route, Scale, ShieldCheck, Soup, TimerOff, Users, UtensilsCrossed, Warehouse } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { Card, Skeleton } from '@/components/ui/card.jsx';
import { ChartCard, MealsArea } from '@/components/charts/ChartCard.jsx';
import { HBars } from '@/components/charts/HBars.jsx';
import { StatTile } from '@/components/charts/StatTile.jsx';
import { stagger } from '@/components/motion/index.jsx';
import { RescueScene } from '@/features/landing/RescueRide.jsx';
import { DonationCard } from '@/features/donations/DonationCard.jsx';
import { OfferList } from '@/features/donations/OfferList.jsx';
import { formatAgo } from '@/lib/format.js';
import { cn } from '@/lib/utils.js';

const Tiles = ({ children }) => <motion.ul variants={stagger} initial="hidden" animate="show" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">{children}</motion.ul>;

/** Same blocks and heights as the finished dashboard. */
export const DashboardSkeleton = () => (
  <div className="grid gap-6">
    <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">{[1, 2, 3, 4].map((n) => <Skeleton key={n} className="h-28 rounded-card" />)}</div>
    <div className="grid gap-5 xl:grid-cols-[1.7fr_1fr]"><Skeleton className="h-88 rounded-card" /><Skeleton className="h-88 rounded-card" /></div>
  </div>
);

export function DonorHero() {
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
  const status = order.map((s) => ({ label: t(`donation.step.${s}`), value: a.byStatus.find((x) => x.status === s)?.count ?? 0 })).filter((r) => r.value);
  return (
    <>
      <Tiles>
        <StatTile icon={ShieldCheck} label={t('admin.pending')} value={a.pendingVerifications} alert={a.pendingVerifications > 0} to="/app/admin/verifications" />
        <StatTile icon={Flag} label={t('admin.complaints')} value={a.openComplaints} alert={a.openComplaints > 0} to="/app/admin/complaints" />
        <StatTile icon={Route} label={t('admin.activeNow')} value={activeCount} to="/app/donations" />
        <StatTile icon={Users} label={t('admin.people')} value={people} to="/app/admin/users" />
      </Tiles>
      {(status.length > 0 || a.cities.length > 0) && (
        <div className="grid gap-5 xl:grid-cols-2">
          {status.length > 0 && <Card className="grid content-start gap-5"><h2 className="text-lg font-bold">{t('admin.byStatus')}</h2><HBars rows={status} /></Card>}
          {a.cities.length > 0 && <Card className="grid content-start gap-5"><h2 className="text-lg font-bold">{t('admin.byCity')}</h2><HBars rows={a.cities.map((c) => ({ label: c.city, value: c.meals }))} /></Card>}
        </div>
      )}
    </>
  );
}

const STEP = {
  posted: Soup, matched: HeartHandshake, accepted: HeartHandshake, volunteer_assigned: Bike, picked_up: PackageOpen,
  delivered: PackageCheck, completed: CircleCheck, expired: TimerOff, cancelled: Ban,
};

function Timeline({ steps }) {
  const { t, i18n } = useTranslation();
  return (
    <ol className="relative mt-5 grid gap-5 before:absolute before:inset-y-3 before:left-4.5 before:w-px before:bg-line">
      {steps.map((s, i) => {
        const Icon = STEP[s.status] ?? Soup;
        const bad = ['expired', 'cancelled'].includes(s.status);
        return (
          <li key={`${s.donationId}${s.status}${i}`} className="relative flex gap-3.5">
            <span aria-hidden="true" className={cn('grid size-9 shrink-0 place-items-center rounded-full ring-4 ring-surface', bad ? 'bg-danger-soft text-danger' : 'bg-soft text-primary')}><Icon className="size-4.5" /></span>
            <div className="min-w-0 pt-0.5 text-sm"><p className="font-semibold">{t(`donation.step.${s.status}`)}</p>
              <p className="flex min-w-0 gap-1.5 text-muted"><Link to={`/app/donations/${s.donationId}`} className="truncate underline-offset-4 hover:text-ink hover:underline">{s.title}</Link><span aria-hidden="true">·</span><span className="shrink-0">{formatAgo(s.at, i18n.resolvedLanguage)}</span></p></div>
          </li>
        );
      })}
    </ol>
  );
}

const NEXT = { donor: ['/app/donate', HandPlatter], ngo: ['/app/offers', Inbox], volunteer: ['/app/offers', Bike], admin: ['/app/admin/users', Users] };

/** What to do first, for someone with nothing to show yet. */
function NextStep({ role }) {
  const { t } = useTranslation();
  const [to, Icon] = NEXT[role];
  return (
    <Card className="grid justify-items-center gap-3 py-10 text-center sm:py-12">
      <span aria-hidden="true" className="grid size-14 place-items-center rounded-full bg-soft text-primary"><Icon className="size-7" /></span>
      <h2 className="text-xl font-bold">{t(`dash.start.${role}`)}</h2><p className="max-w-md text-muted">{t(`dash.start.${role}Text`)}</p>
      <Button asChild className="mt-2"><Link to={to}>{t(`dash.start.${role}Go`)}<ArrowRight /></Link></Button>
    </Card>
  );
}

/** Everything under the greeting. preview: an admin looks at this role, so nothing here asks for a person's own data. */
export function DashboardView({ d, role, ready = true, preview = false }) {
  const { t } = useTranslation();
  const admin = role === 'admin';
  const any = d.total.rescues > 0;
  const c = d.change ?? {};
  const recent = d.recent ?? [];
  return (
    <div className="grid gap-6">
      {['ngo', 'volunteer'].includes(role) && ready && d.offers > 0 && (
        <section aria-labelledby="dash-offers"><h2 id="dash-offers" className="mb-3 text-lg font-bold">{t('offers.title')}</h2>
          {preview ? <Card className="flex items-center gap-4"><span aria-hidden="true" className="grid size-11 place-items-center rounded-full bg-accent-soft text-accent-ink"><Inbox className="size-5" /></span><p className="font-semibold">{t('admin.preview.offers', { count: d.offers })}</p></Card> : <OfferList />}
        </section>
      )}
      {d.active.length > 0 && !admin && (
        <section aria-labelledby="dash-active">
          <div className="mb-3 flex items-center justify-between"><h2 id="dash-active" className="text-lg font-bold">{t('dash.active')}</h2><Button asChild variant="ghost" size="sm"><Link to={role === 'volunteer' ? '/app/task' : '/app/donations'}>{t('dash.seeAll')}</Link></Button></div>
          <motion.ul variants={stagger} initial="hidden" animate="show" className="grid gap-4 xl:grid-cols-2">{d.active.map((x) => <DonationCard key={x.id} d={x} />)}</motion.ul>
        </section>
      )}
      {d.admin && <AdminPanels a={d.admin} activeCount={d.activeCount} />}
      {any ? (
        <section aria-labelledby="dash-month"><h2 id="dash-month" className="text-lg font-bold">{t('dash.month')}</h2>
          <p className="mb-3 text-sm text-muted">{t('chart.compared')}</p>
          <Tiles>
            <StatTile icon={UtensilsCrossed} label={t('dash.meals')} value={d.month.meals} change={c.meals} />
            <StatTile icon={Scale} label={t('dash.kg')} value={d.month.kg} digits={1} change={c.kg} />
            <StatTile icon={Leaf} label={t('dash.co2')} value={d.month.co2eKg} digits={1} change={c.co2eKg} />
            {d.capacity ? <StatTile icon={Warehouse} label={t('dash.capacity')} value={d.capacity.left} note={t('dash.ofDaily', { n: d.capacity.daily })} to="/app/settings" />
              : admin ? <StatTile icon={Route} label={t('dash.rescues')} value={d.month.rescues} change={c.rescues} /> : <StatTile icon={BadgeCheck} label={t('dash.trust')} value={d.trustScore} to="/app/trust" />}
          </Tiles>
        </section>
      ) : ready && <NextStep role={role} />}
      {(any || recent.length > 0) && (
        <div className={cn('grid gap-5', any && recent.length > 0 && 'xl:grid-cols-[1.7fr_1fr]')}>
          {any && <ChartCard title={t(admin || preview ? 'dash.daily' : 'dash.dailyMine', { n: d.series.length })} empty={!d.series.some((x) => x.meals) && t('dash.quiet')}><MealsArea data={d.series} /></ChartCard>}
          {recent.length > 0 && <Card className="min-w-0"><h2 className="text-lg font-bold">{t('dash.recent')}</h2><Timeline steps={recent} /></Card>}
        </div>
      )}
    </div>
  );
}
