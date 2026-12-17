import { Link, useNavigate, useSearchParams } from 'react-router';
import { Bike, HeartHandshake, UtensilsCrossed } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { FormError, Input, PasswordInput, RadioCards, Select } from '@/components/ui/form.jsx';
import { AuthHeading } from '@/features/auth/AuthLayout.jsx';
import { compact, useForm } from '@/hooks/useForm.js';
import { api } from '@/lib/api.js';

const ICONS = { donor: UtensilsCrossed, ngo: HeartHandshake, volunteer: Bike };
export const DONOR_TYPES = ['individual', 'restaurant', 'hotel', 'hostel', 'caterer', 'event_organiser'];

export default function Register() {
  const { t, i18n } = useTranslation();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const asked = params.get('role');
  const form = useForm(
    { role: ICONS[asked] ? asked : 'donor', donorType: 'individual', name: '', orgName: '', email: '', phone: '', city: '', password: '' },
    async ({ donorType, orgName, ...v }) => {
      const body = compact({ ...v, language: i18n.resolvedLanguage, ...(v.role === 'donor' && { donorType }), ...(v.role === 'ngo' && { orgName }) });
      const { email, emailSent } = await api.post('/auth/register', body);
      nav('/verify', { state: { email, emailSent } });
    },
  );
  const { role } = form.values;
  return (
    <form onSubmit={form.submit} noValidate className="grid gap-5">
      <AuthHeading title={t('auth.joinTitle')} page={t('common.register')}>{t('auth.joinText')}</AuthHeading>
      <RadioCards label={t('auth.iAm')} name="role" value={role} onChange={(v) => form.set('role', v)} options={Object.keys(ICONS).map((r) => ({ value: r, label: t(`auth.role.${r}`), icon: ICONS[r] }))} />
      {role === 'donor' && (
        <Select label={t('auth.donorType')} {...form.bind('donorType')}>{DONOR_TYPES.map((d) => <option key={d} value={d}>{t(`auth.donorTypes.${d}`)}</option>)}</Select>
      )}
      {role === 'ngo' && <Input label={t('auth.orgName')} autoComplete="organization" required {...form.bind('orgName')} />}
      <Input label={t('auth.name')} autoComplete="name" required {...form.bind('name')} />
      <Input label={t('auth.email')} type="email" autoComplete="email" required {...form.bind('email')} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Input label={t('auth.phone')} type="tel" autoComplete="tel" {...form.bind('phone')} />
        <Input label={t('auth.city')} autoComplete="address-level2" {...form.bind('city')} />
      </div>
      <PasswordInput label={t('auth.password')} hint={t('auth.passwordHint')} autoComplete="new-password" required {...form.bind('password')} />
      <FormError>{form.formError}</FormError>
      <Button type="submit" size="lg" loading={form.submitting}>{t('auth.create')}</Button>
      <p className="text-center text-sm text-muted">{t('auth.haveAccount')} <Link to="/login" className="font-semibold text-primary underline underline-offset-4">{t('common.login')}</Link></p>
    </form>
  );
}
