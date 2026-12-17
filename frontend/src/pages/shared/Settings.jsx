import { useState } from 'react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { Card } from '@/components/ui/card.jsx';
import { FormError, Input, PasswordInput, Select, Switch } from '@/components/ui/form.jsx';
import { LocationPicker } from '@/components/map/LocationPicker.jsx';
import { PageTitle } from '@/components/layout/PageTitle.jsx';
import { useAuth } from '@/features/auth/AuthContext.jsx';
import { compact, useForm } from '@/hooks/useForm.js';
import { api } from '@/lib/api.js';
import { toastError } from '@/lib/errors.js';

const VEHICLES = ['walk', 'bicycle', 'motorbike', 'car', 'van'];

function Section({ title, hint, children, onSubmit, form, action }) {
  return (
    <Card>
      <form onSubmit={onSubmit} noValidate className="grid gap-5">
        <div><h2 className="text-lg font-bold">{title}</h2>{hint && <p className="mt-1 text-sm text-muted">{hint}</p>}</div>
        {children}
        <FormError>{form?.formError}</FormError>
        {action && <Button type="submit" className="justify-self-start" loading={form?.submitting}>{action}</Button>}
      </form>
    </Card>
  );
}

function Profile() {
  const { t } = useTranslation();
  const { user, setUser } = useAuth();
  const form = useForm({ name: user.name, phone: user.phone ?? '', city: user.city ?? '', address: user.address ?? '', location: user.location }, async (v) => {
    const r = await api.patch('/users/me', compact(v));
    setUser(r.user);
    toast.success(t('app.saved'));
  });
  return (
    <Section title={t('app.settings.profile')} onSubmit={form.submit} form={form} action={t('app.save')}>
      <div className="grid gap-5 sm:grid-cols-2">
        <Input label={t('auth.name')} autoComplete="name" {...form.bind('name')} />
        <Input label={t('auth.phone')} type="tel" autoComplete="tel" {...form.bind('phone')} />
        <Input label={t('app.settings.address')} autoComplete="street-address" {...form.bind('address')} />
        <Input label={t('auth.city')} autoComplete="address-level2" {...form.bind('city')} />
      </div>
      <div className="grid gap-2"><h3 className="text-sm font-semibold">{t('app.settings.place')}</h3><p className="text-sm text-muted">{t('app.settings.placeHelp')}</p>
        <LocationPicker value={form.values.location} onChange={(v) => form.set('location', v)} error={form.errors.location} />
      </div>
    </Section>
  );
}

function Ngo() {
  const { t } = useTranslation();
  const { user, setUser } = useAuth();
  const n = user.ngo;
  const form = useForm({ orgName: n.orgName ?? '', registrationNo: n.registrationNo ?? '', dailyCapacity: n.dailyCapacity, serviceRadiusKm: n.serviceRadiusKm, acceptsNonVeg: n.acceptsNonVeg }, async (v) => {
    const r = await api.patch('/users/me/ngo-profile', compact({ ...v, dailyCapacity: Number(v.dailyCapacity), serviceRadiusKm: Number(v.serviceRadiusKm) }));
    setUser(r.user);
    toast.success(t('app.saved'));
  });
  return (
    <Section title={t('app.settings.ngo')} onSubmit={form.submit} form={form} action={t('app.save')}>
      <div className="grid gap-5 sm:grid-cols-2">
        <Input label={t('auth.orgName')} {...form.bind('orgName')} />
        <Input label={t('app.settings.regNo')} {...form.bind('registrationNo')} />
        <Input label={t('app.settings.capacity')} type="number" min="1" {...form.bind('dailyCapacity')} />
        <Input label={t('app.settings.radius')} type="number" min="1" max="50" {...form.bind('serviceRadiusKm')} />
      </div>
      <Switch label={t('app.settings.nonveg')} checked={form.values.acceptsNonVeg} onChange={(v) => form.set('acceptsNonVeg', v)} />
    </Section>
  );
}

function Vehicle() {
  const { t } = useTranslation();
  const { user, setUser } = useAuth();
  const [busy, setBusy] = useState(false);
  const save = async (e) => {
    setBusy(true);
    try {
      const r = await api.patch('/users/me/availability', { isAvailable: user.volunteer.isAvailable, vehicle: e.target.value });
      setUser(r.user);
      toast.success(t('app.saved'));
    } catch (err) { toastError(err); } finally { setBusy(false); }
  };
  return (
    <Section title={t('app.settings.vehicle')}>
      <Select label={t('app.settings.vehicle')} value={user.volunteer.vehicle} onChange={save} disabled={busy}>{VEHICLES.map((v) => <option key={v} value={v}>{t(`app.settings.vehicles.${v}`)}</option>)}</Select>
    </Section>
  );
}

function Password() {
  const { t } = useTranslation();
  const { start, logout } = useAuth();
  const form = useForm({ currentPassword: '', password: '' }, async (v) => {
    await start(await api.post('/auth/change-password', v));
    form.setValues({ currentPassword: '', password: '' });
    toast.success(t('app.settings.changed'));
  });
  return (
    <Section title={t('app.settings.security')} onSubmit={form.submit} form={form} action={t('app.settings.change')}>
      <div className="grid gap-5 sm:grid-cols-2">
        <PasswordInput label={t('app.settings.current')} autoComplete="current-password" {...form.bind('currentPassword')} />
        <PasswordInput label={t('auth.newPassword')} hint={t('auth.passwordHint')} autoComplete="new-password" {...form.bind('password')} />
      </div>
      <Button variant="danger" className="justify-self-start" onClick={() => logout(true).catch(toastError)}>{t('app.settings.everywhere')}</Button>
    </Section>
  );
}

export default function Settings() {
  const { t } = useTranslation();
  const { user } = useAuth();
  return (
    <div className="mx-auto grid max-w-3xl gap-5">
      <PageTitle title={t('app.settings.title')} />
      <Profile />
      {user.role === 'ngo' && <Ngo />}
      {user.role === 'volunteer' && user.verificationStatus === 'approved' && <Vehicle />}
      <Password />
    </div>
  );
}
