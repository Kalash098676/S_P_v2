import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Card } from '@/components/ui/card.jsx';
import { Switch } from '@/components/ui/form.jsx';
import { useAuth } from '@/features/auth/AuthContext.jsx';
import { api } from '@/lib/api.js';
import { toastError } from '@/lib/errors.js';

export function AvailabilityCard() {
  const { t } = useTranslation();
  const { user, setUser } = useAuth();
  const m = useMutation({
    mutationFn: (isAvailable) => api.patch('/users/me/availability', { isAvailable }),
    onSuccess: (r) => setUser(r.user),
    onError: toastError,
  });
  return <Card><Switch label={t('offers.available')} hint={t('offers.availableHint')} checked={m.isPending ? m.variables : user.volunteer.isAvailable} onChange={(v) => m.mutate(v)} disabled={m.isPending} /></Card>;
}
