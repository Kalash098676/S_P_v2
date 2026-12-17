import { toast } from 'sonner';
import i18n from '@/locales/index.js';

export function errorText(err) {
  const key = `errors.${err?.code}`;
  if (err?.code && i18n.exists(key)) return i18n.t(key, err);
  // Server messages are written for people, but only in English.
  if (err?.status && i18n.resolvedLanguage === 'en') return err.message;
  return i18n.t('errors.SERVER_ERROR');
}
export const fieldText = (msg) => (msg && i18n.resolvedLanguage !== 'en' ? i18n.t('errors.field') : msg);
export const toastError = (err) => toast.error(errorText(err));
