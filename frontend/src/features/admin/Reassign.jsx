import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { Skeleton } from '@/components/ui/card.jsx';
import { Dialog } from '@/components/ui/dialog.jsx';
import { api } from '@/lib/api.js';
import { toastError } from '@/lib/errors.js';

export function Reassign({ id }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const q = useQuery({ queryKey: ['admin', 'volunteers', id], queryFn: () => api.get(`/admin/donations/${id}/volunteers`), enabled: open, staleTime: 0 });
  const m = useMutation({ mutationFn: (volunteerId) => api.post(`/admin/donations/${id}/reassign`, { volunteerId }), onSuccess: () => { setOpen(false); qc.invalidateQueries(); }, onError: toastError });
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>{t('admin.reassign')}</Button>
      <Dialog open={open} onOpenChange={setOpen} title={t('admin.reassign')} description={t('admin.reassignText')}>
        {!q.data ? <Skeleton className="h-32" /> : q.data.volunteers.length ? (
          <ul className="divide-y divide-line">{q.data.volunteers.map((v) => <li key={v.id} className="flex items-center justify-between gap-3 py-3"><div><p className="font-semibold">{v.name}</p><p className="text-sm text-muted">{t('donation.km', { n: v.km })}, {t('donation.detail.trust', { n: v.trustScore })}{!v.available && `, ${t('admin.offline')}`}</p></div><Button size="sm" variant="secondary" disabled={m.isPending} onClick={() => m.mutate(v.id)}>{t('admin.assign')}</Button></li>)}</ul>
        ) : <p className="text-muted">{t('admin.noneNear')}</p>}
        <Button className="mt-5 w-full" variant="outline" disabled={m.isPending} onClick={() => m.mutate(undefined)}>{t('admin.auto')}</Button>
      </Dialog>
    </>
  );
}
