import { lazy, Suspense, useState } from 'react';
import { motion } from 'framer-motion';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Navigation, Plus, Refrigerator } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { Badge, Skeleton } from '@/components/ui/card.jsx';
import { Dialog } from '@/components/ui/dialog.jsx';
import { EmptyState } from '@/components/ui/empty.jsx';
import { FormError, Input, RadioCards } from '@/components/ui/form.jsx';
import { QueryState } from '@/components/ui/states.jsx';
import { LocationPicker } from '@/components/map/LocationPicker.jsx';
import { PageTitle } from '@/components/layout/PageTitle.jsx';
import { stagger, staggerItem } from '@/components/motion/index.jsx';
import { useAuth } from '@/features/auth/AuthContext.jsx';
import { photoUrl } from '@/features/donations/DonationCard.jsx';
import { PhotoUploader } from '@/features/donations/PhotoUploader.jsx';
import { useForm } from '@/hooks/useForm.js';
import { api } from '@/lib/api.js';
import { fieldText, toastError } from '@/lib/errors.js';
import { formatAgo } from '@/lib/format.js';

const MapView = lazy(() => import('@/components/map/MapView.jsx'));
const TONE = { stocked: 'green', low: 'amber', empty: 'red', out_of_service: 'neutral' };

function UpdateForm({ fridge, onDone }) {
  const { t } = useTranslation();
  const form = useForm({ status: fridge.status, photos: [] }, async (v) => {
    await api.post(`/fridges/${fridge.id}/updates`, { status: v.status, photo: v.photos[0] });
    toast.success(t('places.fridges.thanks'));
    onDone();
  });
  return (
    <form onSubmit={form.submit} noValidate className="grid gap-5">
      <RadioCards className="sm:grid-cols-2" label={t('places.fridges.how')} value={form.values.status} onChange={(x) => form.set('status', x)} options={Object.keys(TONE).map((s) => ({ value: s, label: t(`places.fridges.status.${s}`) }))} />
      <PhotoUploader label={t('places.fridges.photo')} max={1} capture value={form.values.photos} onChange={(x) => form.set('photos', x)} error={fieldText(form.errors.photo)} />
      <FormError>{form.formError}</FormError>
      <Button type="submit" loading={form.submitting}>{t('places.fridges.save')}</Button>
    </form>
  );
}
function AddForm({ onDone }) {
  const { t } = useTranslation();
  const form = useForm({ name: '', address: '', location: undefined }, async (v) => { await api.post('/admin/fridges', v); onDone(); });
  return (
    <form onSubmit={form.submit} noValidate className="grid gap-5">
      <Input label={t('places.fridges.name')} {...form.bind('name')} /><Input label={t('places.fridges.address')} {...form.bind('address')} />
      <LocationPicker value={form.values.location} onChange={(x) => form.set('location', x)} error={form.errors.location && fieldText(form.errors.location)} />
      <FormError>{form.formError}</FormError><Button type="submit" loading={form.submitting}>{t('places.fridges.add')}</Button>
    </form>
  );
}

export default function Fridges() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [target, setTarget] = useState(null); // 'new' | fridge
  const admin = user.role === 'admin';
  const canUpdate = user.role === 'volunteer' && user.verificationStatus === 'approved';
  const q = useQuery({ queryKey: ['fridges'], queryFn: () => api.get('/fridges').then((r) => r.fridges) });
  const refresh = () => { setTarget(null); qc.invalidateQueries({ queryKey: ['fridges'] }); };
  const toggle = useMutation({ mutationFn: (f) => api.patch(`/admin/fridges/${f.id}`, { isActive: !f.isActive }), onSuccess: refresh, onError: toastError });
  return (
    <div className="mx-auto grid max-w-6xl gap-5">
      <PageTitle title={t('places.fridges.title')} action={admin && <Button onClick={() => setTarget('new')}><Plus />{t('places.fridges.add')}</Button>}>{t('places.fridges.text')}</PageTitle>
      <QueryState query={q}>
        {(list) => (list.length ? (
          <>
            <div className="isolate h-72 overflow-hidden rounded-card border border-line"><Suspense fallback={<Skeleton className="size-full" />}>
              <MapView label={t('places.fridges.title')} center={user.location ? [user.location.lat, user.location.lng] : undefined} zoom={user.location ? 12 : 5} markers={list.filter((f) => f.isActive).map((f) => ({ ...f, kind: 'fridge', label: f.name, popup: <><strong>{f.name}</strong><br />{t(`places.fridges.status.${f.status}`)}</> }))} />
            </Suspense></div>
            <motion.ul variants={stagger} initial="hidden" animate="show" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {list.map((f) => (
                <motion.li key={f.id} variants={staggerItem} className="flex flex-col overflow-hidden rounded-card border border-line bg-surface shadow-card">
                  {f.lastUpdate?.photo ? <img src={photoUrl(f.lastUpdate.photo, 640)} alt="" loading="lazy" className="h-32 w-full object-cover" /> : <div className="grid h-20 place-items-center bg-soft text-primary"><Refrigerator className="size-8" strokeWidth={1.6} /></div>}
                  <div className="grid flex-1 content-between gap-4 p-5">
                    <div><div className="flex items-start justify-between gap-2"><h2 className="font-bold">{f.name}</h2><Badge tone={TONE[f.status]}>{t(`places.fridges.status.${f.status}`)}</Badge></div>
                      <p className="mt-1 text-sm text-muted">{f.address}</p>
                      <p className="mt-1 text-sm text-muted">{[f.km !== undefined && t('donation.km', { n: f.km }), f.lastUpdate ? t('places.fridges.updated', { when: formatAgo(f.lastUpdate.at, i18n.resolvedLanguage) }) : t('places.fridges.never'), !f.isActive && t('places.fridges.hidden')].filter(Boolean).join(' · ')}</p></div>
                    <div className="flex flex-wrap gap-2">
                      {canUpdate && <Button size="sm" onClick={() => setTarget(f)}>{t('places.fridges.update')}</Button>}
                      <Button asChild size="sm" variant="outline"><a href={`https://www.google.com/maps/dir/?api=1&destination=${f.lat},${f.lng}`} target="_blank" rel="noreferrer"><Navigation />{t('places.fridges.directions')}</a></Button>
                      {admin && <Button size="sm" variant="ghost" disabled={toggle.isPending} onClick={() => toggle.mutate(f)}>{t(f.isActive ? 'places.fridges.hide' : 'places.fridges.showAgain')}</Button>}
                    </div>
                  </div>
                </motion.li>
              ))}
            </motion.ul>
          </>
        ) : <EmptyState title={t('places.fridges.none')} />)}
      </QueryState>
      <Dialog open={Boolean(target)} onOpenChange={() => setTarget(null)} title={target === 'new' ? t('places.fridges.add') : target?.name ?? ''}>{target && (target === 'new' ? <AddForm onDone={refresh} /> : <UpdateForm fridge={target} onDone={refresh} />)}</Dialog>
    </div>
  );
}
