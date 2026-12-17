import { lazy, Suspense, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Check, Navigation, Phone, Radio, Sparkles, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { Badge, Card, Skeleton } from '@/components/ui/card.jsx';
import { Dialog } from '@/components/ui/dialog.jsx';
import { Textarea } from '@/components/ui/form.jsx';
import { ErrorState } from '@/components/ui/states.jsx';
import { Reassign } from '@/features/admin/Reassign.jsx';
import { CustodyPanel } from '@/features/custody/CustodyPanel.jsx';
import { FINISHED, FoodMark, FreshnessRing, StatusBadge, UrgentBadge } from '@/features/donations/bits.jsx';
import { DonationPhoto, photoUrl } from '@/features/donations/DonationCard.jsx';
import { api } from '@/lib/api.js';
import { toastError } from '@/lib/errors.js';
import { formatWhen } from '@/lib/format.js';
import { cn } from '@/lib/utils.js';

const RescueMap = lazy(() => import('@/features/donations/RescueMap.jsx'));

function Timeline({ id, status }) {
  const { t, i18n } = useTranslation();
  const { data } = useQuery({ queryKey: ['timeline', id, status], queryFn: () => api.get(`/donations/${id}/timeline`), placeholderData: (p) => p });
  if (!data) return <Skeleton className="h-40" />;
  const proof = { picked_up: 'pickup', delivered: 'delivery' };
  return (
    <ol className="grid">
      {data.history.map((h, i) => {
        const bad = ['expired', 'cancelled'].includes(h.status);
        const last = i === data.history.length - 1;
        const c = data.custody.find((x) => x.step === proof[h.status]);
        return (
          <li key={`${h.status}-${h.at}`} className="relative flex gap-4 pb-6 last:pb-0">
            {!last && <span aria-hidden="true" className="absolute top-7 bottom-0 left-3.5 w-0.5 bg-line" />}
            <span className={cn('relative grid size-7.5 shrink-0 place-items-center rounded-full', bad ? 'bg-danger-soft text-danger' : last ? 'bg-primary text-on-primary' : 'bg-soft text-primary')}>{bad ? <X className="size-4" /> : <Check className="size-4" strokeWidth={3} />}</span>
            <div className="min-w-0">
              <p className="font-semibold">{t(`donation.step.${h.status}`)}</p>
              <p className="text-sm text-muted">{formatWhen(h.at, i18n.resolvedLanguage)}{h.note && i18n.exists(`donation.note.${h.note}`) && `. ${t(`donation.note.${h.note}`)}`}</p>
              {c?.photo && <img src={photoUrl(c.photo, 240)} alt={t('donation.detail.proof')} loading="lazy" className="mt-2 h-24 w-32 rounded-control object-cover" />}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Person({ role, p }) {
  const { t } = useTranslation();
  return (
    <li className="flex items-center gap-3">
      <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-soft font-display font-bold text-primary">{p.name?.[0]}</span>
      <div className="min-w-0 flex-1"><p className="truncate font-semibold">{p.name}</p><p className="text-sm text-muted">{t(`donation.detail.${role}`)}, {t('donation.detail.trust', { n: p.trustScore })}</p></div>
      {p.phone && <Button asChild variant="secondary" size="icon"><a href={`tel:${p.phone}`} aria-label={t('donation.detail.call', { name: p.name })}><Phone /></a></Button>}
    </li>
  );
}

function Cancel({ d, onDone }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const m = useMutation({ mutationFn: () => api.post(`/donations/${d.id}/cancel`, { reason: reason || undefined }), onSuccess: () => { setOpen(false); onDone(); }, onError: toastError });
  return (
    <>
      <Button variant="ghost" className="justify-self-start text-danger" onClick={() => setOpen(true)}>{t('donation.detail.cancel')}</Button>
      <Dialog open={open} onOpenChange={setOpen} title={t('donation.detail.cancelTitle')} description={t('donation.detail.cancelText')}>
        <Textarea label={`${t('donation.detail.cancelReason')} (${t('app.optional')})`} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
        <div className="mt-5 flex justify-end gap-2"><Button variant="ghost" onClick={() => setOpen(false)}>{t('donation.detail.keep')}</Button><Button variant="danger" loading={m.isPending} onClick={() => m.mutate()}>{t('donation.detail.cancel')}</Button></div>
      </Dialog>
    </>
  );
}

const directions = (p) => `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`;

export function DonationView({ id, card }) {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const lang = i18n.resolvedLanguage;
  const key = ['donation', id];
  const q = useQuery({ queryKey: key, queryFn: () => api.get(`/donations/${id}`).then((r) => r.donation) });
  const tracking = Boolean(q.data?.can.track);
  const route = useQuery({ queryKey: ['route', id], queryFn: () => api.get(`/donations/${id}/route`), enabled: tracking, refetchInterval: 30_000 });
  if (q.isError && !q.data) return <ErrorState error={q.error} onRetry={q.refetch} />;
  const d = q.data ?? card;
  if (!d) return <div className="grid gap-4"><Skeleton className="h-64" /><Skeleton className="h-40" /></div>;
  const full = Boolean(q.data);
  const changed = (next) => { if (next) qc.setQueryData(key, next); qc.invalidateQueries(); };
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[1.5fr_1fr]">
      <div className="grid min-w-0 gap-5">
        <section className="overflow-hidden rounded-card border border-line bg-surface shadow-card">
          <DonationPhoto d={d} width={1000} className="h-52 overflow-hidden sm:h-72" />
          <div className="flex items-start justify-between gap-4 p-5 sm:p-6">
            <div className="min-w-0">
              <div className="flex flex-wrap gap-2"><StatusBadge status={d.status} />{!FINISHED.includes(d.status) && <UrgentBadge {...d} />}</div>
              <h1 className="mt-2 text-2xl font-extrabold break-words sm:text-3xl">{d.title}</h1>
              <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-muted"><span>{t('donation.servings', { count: d.servings })}</span><span>{t('donation.kg', { n: d.quantityKg })}</span><FoodMark type={d.foodType} /></p>
            </div>
            {!FINISHED.includes(d.status) && <FreshnessRing createdAt={d.createdAt} expiresAt={d.expiresAt} size={84} />}
          </div>
        </section>
        {full && <CustodyPanel d={d} onChange={changed} />}
        {full && (
          <Card className="grid gap-5">
            <dl className="grid gap-4 sm:grid-cols-2">
              <div><dt className="text-sm text-muted">{t('donation.detail.collect')}</dt><dd className="font-semibold">{t('donation.detail.between', { from: formatWhen(d.pickupFrom, lang), to: formatWhen(d.pickupUntil, lang) })}</dd></div>
              <div><dt className="text-sm text-muted">{t('donation.detail.safe')}</dt><dd className="font-semibold">{formatWhen(d.safeUntil, lang)}</dd></div>
              <div className="sm:col-span-2"><dt className="text-sm text-muted">{t('donation.detail.contains')}</dt><dd className="mt-1 flex flex-wrap gap-2">{d.allergens.length ? d.allergens.map((a) => <Badge key={a} tone="amber">{t(`donation.allergen.${a}`)}</Badge>) : t('donation.detail.none')}</dd></div>
            </dl>
            {d.notes && <p className="rounded-control bg-raised p-4">{d.notes}</p>}
            {d.cancelReason && <p className="rounded-control bg-danger-soft p-4 text-danger">{d.cancelReason}</p>}
            {d.aiEstimate?.servings && <p className="flex items-center gap-2 text-sm text-muted"><Sparkles className="size-4 text-accent-ink" />{t('donation.detail.aiDiff', { ai: d.aiEstimate.servings, final: d.servings })}</p>}
          </Card>
        )}
        {full && (
          <Card className="grid gap-4">
            <div className="h-72 overflow-hidden rounded-control"><Suspense fallback={<Skeleton className="size-full" />}>
              <RescueMap pickup={{ lat: d.lat, lng: d.lng }} drop={d.drop} route={route.data?.points} live={route.data?.active} labels={{ map: t('donation.detail.map'), pickup: t('donation.detail.pickupAt'), volunteer: t('donation.detail.volunteer') }} />
            </Suspense></div>
            {tracking && route.data?.points.length > 0 && <p className="flex items-center gap-2 text-sm font-semibold text-primary"><Radio className="size-4" />{t('donation.detail.live')}</p>}
            {!d.exact && <p className="text-sm text-muted">{t('donation.detail.area')}</p>}
            {[[d.exact && { ...d, name: d.address }, 'pickupAt'], [d.drop && { ...d.drop, name: [d.drop.name, d.drop.address].filter(Boolean).join(', ') }, 'dropAt']].map(([p, k]) => p && (
              <div key={k} className="flex items-center justify-between gap-3">
                <div className="min-w-0"><p className="text-sm text-muted">{t(`donation.detail.${k}`)}</p><p className="font-medium">{p.name}</p></div>
                {p.lat && <Button asChild variant="outline" size="sm" className="h-11"><a href={directions(p)} target="_blank" rel="noreferrer"><Navigation />{t('donation.detail.directions')}</a></Button>}
              </div>
            ))}
          </Card>
        )}
      </div>
      <div className="grid min-w-0 gap-5">
        {full ? (
          <>
            <Card className="grid gap-4"><h2 className="text-lg font-bold">{t('donation.detail.people')}</h2><ul className="grid gap-4">{['donor', 'ngo', 'volunteer'].map((r) => d[r] && <Person key={r} role={r} p={d[r]} />)}</ul></Card>
            {d.relation !== 'offered' && <Card className="grid gap-5"><h2 className="text-lg font-bold">{t('donation.detail.progress')}</h2><Timeline id={id} status={d.status} /></Card>}
            {d.can.reassign && <Reassign id={id} />}
            {d.can.cancel && <Cancel d={d} onDone={changed} />}
          </>
        ) : <Skeleton className="h-64" />}
      </div>
    </div>
  );
}

export default function DonationDetail() {
  const { t } = useTranslation();
  const { id } = useParams();
  const { state } = useLocation();
  const nav = useNavigate();
  return (
    <div className="mx-auto max-w-6xl">
      <Button variant="ghost" className="mb-3 -ml-3" onClick={() => (window.history.length > 1 ? nav(-1) : nav('/app'))}><ArrowLeft />{t('donation.detail.back')}</Button>
      <DonationView id={id} card={state?.card} />
    </div>
  );
}
