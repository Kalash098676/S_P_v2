import { Link, useLocation, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { FormError, Input, PasswordInput } from '@/components/ui/form.jsx';
import { AuthHeading } from '@/features/auth/AuthLayout.jsx';
import { DemoLogin } from '@/features/auth/DemoLogin.jsx';
import { useAuth } from '@/features/auth/AuthContext.jsx';
import { useForm } from '@/hooks/useForm.js';
import { api } from '@/lib/api.js';

export default function Login() {
  const { t } = useTranslation();
  const { start } = useAuth();
  const nav = useNavigate();
  const { state } = useLocation();
  const form = useForm({ email: state?.email ?? '', password: '' }, async (v) => {
    try {
      await start(await api.post('/auth/login', v));
    } catch (err) {
      if (err.code !== 'EMAIL_NOT_VERIFIED') throw err;
      const r = await api.post('/auth/resend-otp', { email: v.email }).catch((e) => ({ emailSent: e.code === 'OTP_COOLDOWN' }));
      nav('/verify', { state: { email: v.email, emailSent: r.emailSent } });
    }
  });
  return (
    <>
    <form onSubmit={form.submit} noValidate className="grid gap-5">
      <AuthHeading title={t('auth.welcome')} page={t('common.login')}>{t('auth.noAccount')} <Link to="/register" className="font-semibold text-primary underline underline-offset-4">{t('auth.create')}</Link></AuthHeading>
      <FormError>{form.formError}</FormError>
      <Input label={t('auth.email')} type="email" autoComplete="email" required {...form.bind('email')} />
      <PasswordInput label={t('auth.password')} autoComplete="current-password" required {...form.bind('password')} />
      <Link to="/forgot-password" className="-mt-2 justify-self-end py-1 text-sm font-semibold text-primary">{t('auth.forgot')}</Link>
      <Button type="submit" size="lg" loading={form.submitting}>{t('common.login')}</Button>
    </form>
    <DemoLogin />
    </>
  );
}
