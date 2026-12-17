import { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { CodeInput, FormError } from '@/components/ui/form.jsx';
import { AuthHeading } from '@/features/auth/AuthLayout.jsx';
import { useAuth } from '@/features/auth/AuthContext.jsx';
import { useForm } from '@/hooks/useForm.js';
import { api } from '@/lib/api.js';
import { toastError } from '@/lib/errors.js';

export default function Verify() {
  const { t } = useTranslation();
  const { state } = useLocation();
  const { start } = useAuth();
  const [wait, setWait] = useState(60);
  const [sent, setSent] = useState(state?.emailSent !== false);
  const form = useForm({ code: '' }, async ({ code }) => start(await api.post('/auth/verify-otp', { email: state.email, code })));
  useEffect(() => {
    if (wait <= 0) return undefined;
    const id = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);
  if (!state?.email) return <Navigate to="/login" replace />;
  const resend = async () => {
    try {
      const { emailSent } = await api.post('/auth/resend-otp', { email: state.email });
      setSent(emailSent);
      setWait(60);
      if (emailSent) toast.success(t('auth.resent'));
    } catch (err) {
      if (err.retryAfter) setWait(err.retryAfter);
      toastError(err);
    }
  };
  return (
    <form onSubmit={form.submit} noValidate className="grid gap-5">
      <AuthHeading title={t('auth.verifyTitle')}>{t('auth.verifyText', { email: state.email })}</AuthHeading>
      {!sent && <FormError>{t('auth.notSent')}</FormError>}
      <CodeInput label={t('auth.code')} name="code" autoFocus value={form.values.code} onChange={(v) => form.set('code', v)} />
      <FormError>{form.formError}</FormError>
      <Button type="submit" size="lg" loading={form.submitting} disabled={form.values.code.length !== 6}>{t('auth.verify')}</Button>
      <Button variant="ghost" disabled={wait > 0} onClick={resend}>{wait > 0 ? t('auth.resendIn', { s: wait }) : t('auth.resend')}</Button>
    </form>
  );
}
