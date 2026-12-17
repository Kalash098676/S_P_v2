import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { Card } from '@/components/ui/card.jsx';
import { FormError, Input, RadioCards, Switch, Textarea } from '@/components/ui/form.jsx';
import { LocationPicker } from '@/components/map/LocationPicker.jsx';
import { PageTitle } from '@/components/layout/PageTitle.jsx';
import { SuccessCheck } from '@/components/motion/SuccessCheck.jsx';
import { useAuth } from '@/features/auth/AuthContext.jsx';
import { QuickFill } from '@/features/ai/QuickFill.jsx';
import { FoodMark } from '@/features/donations/bits.jsx';
import { PhotoUploader } from '@/features/donations/PhotoUploader.jsx';
import { useForm } from '@/hooks/useForm.js';
import { api } from '@/lib/api.js';
import { fieldText } from '@/lib/errors.js';
import { toLocalInput } from '@/lib/format.js';
import { cn } from '@/lib/utils.js';

export const ALLERGENS = ['gluten', 'dairy', 'nuts', 'egg', 'soy', 'fish', 'shellfish', 'sesame', 'mustard'];
const KG_PER_SERVING = 0.4;
const hoursFromNow = (h) => toLocalInput(Date.now() + h * 3_600_000);

function Section({ title, children }) {
  return <Card className="grid gap-6"><h2 className="text-xl font-bold">{title}</h2>{children}</Card>;
}

export default function NewDonation() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const nav = useNavigate();
  const qc = useQueryClient();
  const eventId = useSearchParams()[0].get('event') ?? undefined;
  const event = useQuery({ queryKey: ['event', eventId], queryFn: () => api.get(`/events/${eventId}`).then((r) => r.event), enabled: Boolean(eventId), retry: false }).data;
  const usable = event && ['scheduled', 'alerted'].includes(event.status);
  const [posted, setPosted] = useState(false);
  const form = useForm({
    photos: [], title: '', items: [], servings: '', quantityKg: '', foodType: '', allergens: [], notes: '',
    pickupFrom: toLocalInput(Date.now()), pickupUntil: hoursFromNow(3), safeUntil: hoursFromNow(4),
    address: user.address ?? '', city: user.city ?? '', location: user.location, allowFridge: true, source: 'manual', aiEstimate: undefined,
  }, async (v) => {
    const num = (x) => (x === '' ? undefined : Number(x));
    const { donation } = await api.post('/donations', {
      ...v,
      ...(usable && { eventId, source: v.source === 'manual' ? 'event' : v.source }),
      foodType: v.foodType || undefined,
      servings: num(v.servings),
      quantityKg: num(v.quantityKg),
      location: v.location ?? undefined,
      pickupFrom: new Date(v.pickupFrom), pickupUntil: new Date(v.pickupUntil), safeUntil: new Date(v.safeUntil),
    });
    qc.invalidateQueries({ queryKey: ['donations'] });
    qc.invalidateQueries({ queryKey: ['events'] });
    setPosted(true);
    setTimeout(() => nav(`/app/donations/${donation.id}`, { replace: true }), 1700);
  });
  const { values: v, set, bind } = form;
  const { setValues } = form;
  useEffect(() => {
    if (usable) setValues((x) => ({ ...x, address: event.address, location: event.location, foodType: event.foodType }));
  }, [usable, event, setValues]);
  // The estimate is kept untouched, so it can be compared with what the donor posts.
  const fill = (e) => setValues((x) => {
    const { pickupUntil, safeUntil, notes, isFood, ...aiEstimate } = e;
    const keep = (next, old) => next ?? old;
    const kg = e.quantityKg ?? (e.servings && Number((e.servings * KG_PER_SERVING).toFixed(1)));
    return {
      ...x,
      title: keep(e.title, x.title), items: e.items?.length ? e.items : x.items,
      servings: String(keep(e.servings, x.servings)), quantityKg: String(keep(kg, x.quantityKg)),
      foodType: keep(e.foodType, x.foodType), allergens: e.allergens?.length ? [...new Set([...x.allergens, ...e.allergens])] : x.allergens,
      notes: x.notes || notes || '',
      pickupUntil: pickupUntil ? toLocalInput(pickupUntil) : x.pickupUntil,
      safeUntil: safeUntil ? toLocalInput(safeUntil) : x.safeUntil,
      source: e.source, aiEstimate,
    };
  });
  const toggle = (a) => set('allergens', v.allergens.includes(a) ? v.allergens.filter((x) => x !== a) : [...v.allergens, a]);
  const onServings = (e) => {
    const n = e.target.value;
    const followed = v.quantityKg === '' || Number(v.quantityKg) === Number((v.servings * KG_PER_SERVING).toFixed(1));
    set('servings', n);
    if (followed) set('quantityKg', n ? String(Number((n * KG_PER_SERVING).toFixed(1))) : '');
  };

  if (posted) {
    return (
      <div role="status" className="grid min-h-[60vh] place-content-center justify-items-center gap-3 text-center">
        <SuccessCheck /><h1 className="mt-3 text-2xl font-extrabold">{t('donation.form.posted')}</h1><p className="text-muted">{t('donation.form.postedText')}</p>
      </div>
    );
  }
  return (
    <form onSubmit={form.submit} noValidate className="mx-auto grid max-w-3xl gap-5">
      <PageTitle title={t('donation.form.title')}>{usable && t('places.events.from', { name: event.name })}</PageTitle>
      <QuickFill onFill={fill} canAddPhoto={v.photos.length < 5} onPhoto={(url) => setValues((x) => ({ ...x, photos: [...x.photos, url] }))} />
      <Section title={t('donation.form.food')}>
        <PhotoUploader label={t('donation.form.photos')} hint={t('donation.form.photosHint')} value={v.photos} onChange={(x) => set('photos', x)} error={fieldText(form.errors.photos)} />
        <Input label={t('donation.form.what')} placeholder={t('donation.form.whatPh')} {...bind('title')} />
        <div className="grid gap-5 sm:grid-cols-2">
          <Input label={t('donation.form.servings')} type="number" inputMode="numeric" min="1" {...bind('servings')} onChange={onServings} />
          <Input label={t('donation.form.kg')} hint={t('donation.form.kgHint')} type="number" inputMode="decimal" min="0.1" step="0.1" {...bind('quantityKg')} />
        </div>
        <RadioCards
          label={t('donation.form.type')} name="foodType" value={v.foodType} onChange={(x) => set('foodType', x)} error={fieldText(form.errors.foodType)}
          options={['veg', 'egg', 'nonveg'].map((f) => ({ value: f, label: <FoodMark type={f} /> }))}
        />
        <fieldset className="grid gap-2"><legend className="mb-2 text-sm font-semibold">{t('donation.form.allergens')}</legend>
          <div className="flex flex-wrap gap-2">
            {ALLERGENS.map((a) => {
              const on = v.allergens.includes(a);
              return <button key={a} type="button" aria-pressed={on} onClick={() => toggle(a)} className={cn('min-h-10 rounded-full border px-4 text-sm font-medium transition-[background-color,transform] active:scale-95', on ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line bg-surface hover:bg-raised')}>{t(`donation.allergen.${a}`)}</button>;
            })}
          </div>
        </fieldset>
        <Textarea label={t('donation.form.notes')} placeholder={t('donation.form.notesPh')} maxLength={500} {...bind('notes')} />
      </Section>
      <Section title={t('donation.form.time')}>
        <div className="grid gap-5 sm:grid-cols-2">
          <Input label={t('donation.form.pickupFrom')} type="datetime-local" {...bind('pickupFrom')} />
          <Input label={t('donation.form.pickupUntil')} type="datetime-local" {...bind('pickupUntil')} />
        </div>
        <Input label={t('donation.form.safeUntil')} hint={t('donation.form.safeHint')} type="datetime-local" {...bind('safeUntil')} />
      </Section>
      {v.pickupUntil > v.safeUntil && <p role="status" className="rounded-control bg-accent-soft p-3 text-sm font-medium text-accent-ink">{t('donation.form.safeFirst')}</p>}
      <Section title={t('donation.form.place')}>
        <Input label={t('donation.form.address')} hint={t('donation.form.addressHint')} autoComplete="street-address" {...bind('address')} />
        <LocationPicker value={v.location} onChange={(x) => set('location', x)} error={form.errors.location && t('donation.form.needPlace')} />
        <Switch label={t('donation.form.fridge')} hint={t('donation.form.fridgeHint')} checked={v.allowFridge} onChange={(x) => set('allowFridge', x)} />
      </Section>
      <FormError>{form.formError}</FormError>
      <Button type="submit" variant="accent" size="lg" loading={form.submitting}>{t('donation.form.submit')}</Button>
    </form>
  );
}
