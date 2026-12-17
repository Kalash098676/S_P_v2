import { useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { CodeInput, FormError, Input, PasswordInput } from '@/components/ui/form.jsx';
import { AuthHeading } from '@/features/auth/AuthLayout.jsx';
import { useForm } from '@/hooks/useForm.js';
import { api } from '@/lib/api.js';

export default function Forgot() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const [step, setStep] = useState('email');
  const ask = useForm({ email: '' }, async (v) => { await api.post('/auth/forgot-password', v); setStep('reset'); });
  const { email } = ask.values;
  const reset = useForm({ code: '', password: '' }, async (v) => {
    await api.post('/auth/reset-password', { email, ...v });
    toast.success(t('auth.resetDone'));
    nav('/login', { replace: true, state: { email } });
  });
  if (step === 'email') {
    return (
      <form onSubmit={ask.submit} noValidate className="grid gap-5">
        <AuthHeading title={t('auth.forgotTitle')}>{t('auth.forgotText')}</AuthHeading>
        <Input label={t('auth.email')} type="email" autoComplete="email" required {...ask.bind('email')} />
        <FormError>{ask.formError}</FormError>
        <Button type="submit" size="lg" loading={ask.submitting}>{t('auth.sendCode')}</Button>
      </form>
    );
  }
  return (
    <form onSubmit={reset.submit} noValidate className="grid gap-5">
      <AuthHeading title={t('auth.resetTitle')}>{t('auth.resetText', { email })}</AuthHeading>
      <CodeInput label={t('auth.code')} name="code" autoFocus value={reset.values.code} onChange={(v) => reset.set('code', v)} />
      <PasswordInput label={t('auth.newPassword')} hint={t('auth.passwordHint')} autoComplete="new-password" {...reset.bind('password')} />
      <FormError>{reset.formError}</FormError>
      <Button type="submit" size="lg" loading={reset.submitting}>{t('app.settings.change')}</Button>
      <Button variant="ghost" onClick={() => setStep('email')}>{t('auth.resend')}</Button>
    </form>
  );
}
