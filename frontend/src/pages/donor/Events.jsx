import { useState } from 'react';
import { Link } from 'react-router';
import { motion } from 'framer-motion';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, Plus, UsersRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { Badge } from '@/components/ui/card.jsx';
import { Dialog } from '@/components/ui/dialog.jsx';
import { EmptyState } from '@/components/ui/empty.jsx';
import { FormError, Input, RadioCards, Select } from '@/components/ui/form.jsx';
import { QueryState } from '@/components/ui/states.jsx';
import { LocationPicker } from '@/components/map/LocationPicker.jsx';
import { PageTitle } from '@/components/layout/PageTitle.jsx';
import { stagger, staggerItem } from '@/components/motion/index.jsx';
import { useAuth } from '@/features/auth/AuthContext.jsx';
import { FoodMark } from '@/features/donations/bits.jsx';
import { useForm } from '@/hooks/useForm.js';
import { api } from '@/lib/api.js';
import { fieldText, toastError } from '@/lib/errors.js';
import { formatWhen, toLocalInput } from '@/lib/format.js';

const TYPES = ['wedding', 'function', 'corporate', 'festival', 'other'];
const TONE = { scheduled: 'amber', alerted: 'green', donated: 'green' };

function EventForm({ event, onDone }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const day = 86_400_000;
  const form = useForm(event ? { ...event, startsAt: toLocalInput(event.startsAt), endsAt: toLocalInput(event.endsAt) } : { name: '', type: 'wedding', guests: '', foodType: 'veg', startsAt: toLocalInput(Date.now() + day), endsAt: toLocalInput(Date.now() + day + 5 * 3_600_000), address: user.address ?? '', location: user.location }, async (v) => {
    const body = { name: v.name, type: v.type, guests: v.guests === '' ? undefined : Number(v.guests), foodType: v.foodType, startsAt: new Date(v.startsAt), endsAt: new Date(v.endsAt), address: v.address, location: v.location ?? undefined };
    await (event ? api.patch(`/events/${event.id}`, body) : api.post('/events', body));
    onDone();
  });
  const { bind, values: v, set } = form;
  return (
    <form onSubmit={form.submit} noValidate className="grid gap-5">
      <Input label={t('places.events.name')} {...bind('name')} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Select label={t('places.events.type')} {...bind('type')}>{TYPES.map((x) => <option key={x} value={x}>{t(`places.events.types.${x}`)}</option>)}</Select>
        <Input type="number" min="5" inputMode="numeric" label={t('places.events.guests')} {...bind('guests')} />
        <Input type="datetime-local" label={t('places.events.starts')} {...bind('startsAt')} />
        <Input type="datetime-local" label={t('places.events.ends')} {...bind('endsAt')} />
      </div>
      <RadioCards label={t('places.events.food')} name="foodType" value={v.foodType} onChange={(x) => set('foodType', x)} options={['veg', 'egg', 'nonveg'].map((f) => ({ value: f, label: <FoodMark type={f} /> }))} />
      <Input label={t('places.events.address')} autoComplete="street-address" {...bind('address')} />
      <LocationPicker value={v.location} onChange={(x) => set('location', x)} error={form.errors.location && fieldText(form.errors.location)} />
      <FormError>{form.formError}</FormError>
      <Button type="submit" size="lg" loading={form.submitting}>{t(event ? 'app.save' : 'places.events.add')}</Button>
    </form>
  );
}

export default function Events() {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage;
  const qc = useQueryClient();
  const [editing, setEditing] = useState(null); // null | 'new' | event
  const q = useQuery({ queryKey: ['events'], queryFn: () => api.get('/events').then((r) => r.events) });
  const cancel = useMutation({ mutationFn: (id) => api.post(`/events/${id}/cancel`), onSuccess: () => qc.invalidateQueries({ queryKey: ['events'] }), onError: toastError });
  const add = <Button onClick={() => setEditing('new')}><Plus />{t('places.events.add')}</Button>;
  return (
    <div className="mx-auto max-w-5xl">
      <PageTitle title={t('places.events.title')} action={q.data?.length > 0 && add}>{t('places.events.text')}</PageTitle>
      <div className="mt-5"><QueryState query={q}>
        {(events) => (events.length ? (
          <motion.ul variants={stagger} initial="hidden" animate="show" className="grid gap-4 md:grid-cols-2">
            {events.map((e) => {
              const over = new Date(e.endsAt) < Date.now() && e.status === 'scheduled';
              const open = ['scheduled', 'alerted'].includes(e.status);
              return (
                <motion.li key={e.id} variants={staggerItem} className="grid content-between gap-4 rounded-card border border-line bg-surface p-5 shadow-card">
                  <div className="grid gap-2">
                    <div className="flex items-start justify-between gap-3"><h2 className="text-lg font-bold">{e.name}</h2><Badge tone={TONE[e.status]}>{t(`places.events.status.${over ? 'closed' : e.status}`)}</Badge></div>
                    <p className="flex items-center gap-2 text-sm text-muted"><CalendarDays className="size-4 shrink-0" />{formatWhen(e.startsAt, lang)} – {formatWhen(e.endsAt, lang)}</p>
                    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted"><span className="flex items-center gap-2"><UsersRound className="size-4" />{t('places.events.people', { n: e.guests })}</span><FoodMark type={e.foodType} /></p>
                    {e.status === 'alerted' && <p className="font-semibold text-primary">{t('places.events.alerted', { count: e.alertedCount ?? 0 })}</p>}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {open && <Button asChild size="sm" variant={e.status === 'alerted' ? 'accent' : 'secondary'}><Link to={`/app/donate?event=${e.id}`}>{t('places.events.donate')}</Link></Button>}
                    {e.donationId && <Button asChild size="sm" variant="secondary"><Link to={`/app/donations/${e.donationId}`}>{t('places.events.see')}</Link></Button>}
                    {e.status === 'scheduled' && !over && <Button size="sm" variant="ghost" onClick={() => setEditing(e)}>{t('places.events.edit')}</Button>}
                    {open && !over && <Button size="sm" variant="ghost" loading={cancel.isPending && cancel.variables === e.id} onClick={() => cancel.mutate(e.id)}>{t('app.cancel')}</Button>}
                  </div>
                </motion.li>
              );
            })}
          </motion.ul>
        ) : <EmptyState title={t('places.events.empty')} action={add}>{t('places.events.emptyText')}</EmptyState>)}
      </QueryState></div>
      <Dialog open={Boolean(editing)} onOpenChange={() => setEditing(null)} title={editing === 'new' ? t('places.events.add') : editing?.name ?? ''} className="max-w-2xl">
        {editing && <EventForm event={editing === 'new' ? null : editing} onDone={() => { setEditing(null); qc.invalidateQueries({ queryKey: ['events'] }); }} />}
      </Dialog>
    </div>
  );
}
