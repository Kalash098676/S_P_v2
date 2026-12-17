import { Link, useLocation, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button.jsx';
import { FormError, Input, PasswordInput } from '@/components/ui/form.jsx';
import { AuthHeading } from '@/features/auth/AuthLayout.jsx';
import { DemoLogin } from '@/features/auth/DemoLogin.jsx';
import { useAuth } from '@/features/auth/AuthContext.jsx';
import { useForm } from '@/hooks/useForm.js';
import { api } from '@/lib/api.js';
import { DEMO_ADMIN, DEMO_MODE } from '@/lib/config.js';

/** Shows the admin login on the page while demo mode is on and both values are set in Vercel. */
function AdminDemoCard({ form }) {
  const { t } = useTranslation();
  if (!DEMO_MODE || !DEMO_ADMIN.email || !DEMO_ADMIN.password) return null;
  const fill = () => {
    form.set('email', DEMO_ADMIN.email);
    form.set('password', DEMO_ADMIN.password);
  };
  return (
    <section aria-labelledby="admin-demo-title" className="rounded-card border border-line bg-raised p-4 text-sm">
      <h2 id="admin-demo-title" className="flex items-center gap-2 font-bold">
        <ShieldCheck className="size-4 text-primary" />
        {t('auth.adminDemoTitle')}
      </h2>
      <p className="mt-1 text-muted">{t('auth.adminDemoText')}</p>
      <dl className="mt-3 grid gap-1">
        <div className="flex flex-wrap gap-x-2">
          <dt className="text-muted">{t('auth.email')}:</dt>
          <dd className="font-mono break-all text-ink select-all">{DEMO_ADMIN.email}</dd>
        </div>
        <div className="flex flex-wrap gap-x-2">
          <dt className="text-muted">{t('auth.password')}:</dt>
          <dd className="font-mono break-all text-ink select-all">{DEMO_ADMIN.password}</dd>
        </div>
      </dl>
      <Button type="button" variant="secondary" size="sm" className="mt-3" onClick={fill}>
        {t('auth.adminDemoFill')}
      </Button>
    </section>
  );
}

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
        <AuthHeading title={t('auth.welcome')} page={t('common.login')}>
          {t('auth.noAccount')}{' '}
          <Link to="/register" className="font-semibold text-primary underline underline-offset-4">{t('auth.create')}</Link>
        </AuthHeading>
        <AdminDemoCard form={form} />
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
