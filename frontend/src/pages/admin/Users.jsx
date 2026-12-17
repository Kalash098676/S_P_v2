import { useDeferredValue, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { Badge } from '@/components/ui/card.jsx';
import { Dialog } from '@/components/ui/dialog.jsx';
import { Input, Select, Textarea } from '@/components/ui/form.jsx';
import { PageTitle } from '@/components/layout/PageTitle.jsx';
import { Paged, Table } from '@/features/admin/Paged.jsx';
import { api } from '@/lib/api.js';
import { fieldText, toastError } from '@/lib/errors.js';

const TONE = { approved: 'green', pending: 'amber', rejected: 'red', suspended: 'red' };

export default function Users() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [target, setTarget] = useState(null);
  const [reason, setReason] = useState('');
  const search = useDeferredValue(q);
  const m = useMutation({
    mutationFn: () => api.patch(`/admin/users/${target.id}/status`, { isActive: !target.isActive, reason }),
    onSuccess: () => { setTarget(null); setReason(''); qc.invalidateQueries({ queryKey: ['admin'] }); },
    onError: (e) => !e.fields && toastError(e),
  });
  const label = (u) => t(u?.isActive ? 'admin.u.deactivate' : 'admin.u.activate');
  return (
    <div className="mx-auto max-w-6xl">
      <PageTitle title={t('admin.nav.users')} />
      <div className="my-5 grid gap-3 sm:grid-cols-[1fr_14rem]">
        <Input label={t('admin.u.search')} type="search" value={q} onChange={(e) => setQ(e.target.value)} />
        <Select label={t('admin.u.role')} value={role} onChange={(e) => setRole(e.target.value)}><option value="">{t('admin.u.all')}</option>{['donor', 'ngo', 'volunteer', 'admin'].map((r) => <option key={r} value={r}>{t(`admin.role.${r}`)}</option>)}</Select>
      </div>
      <Paged path="users" params={{ q: search, role }}>
        {(items) => (
          <Table label={t('admin.nav.users')} head={['name', 'role', 'trust', 'status', 'action'].map((k) => t(`admin.u.${k}`))}>
            {items.map((u) => (
              <tr key={u.id}>
                <td><span className="block font-semibold">{u.name}</span><span className="text-sm text-muted">{[u.email, u.city].filter(Boolean).join(', ')}</span></td>
                <td>{t(`admin.role.${u.role}`)}</td>
                <td className="tabular">{u.role === 'admin' ? '–' : u.trustScore}</td>
                <td><span className="flex flex-wrap gap-1.5"><Badge tone={u.isActive ? 'green' : 'red'}>{t(u.isActive ? 'admin.u.active' : 'admin.u.inactive')}</Badge>{u.verificationStatus !== 'none' && <Badge tone={TONE[u.verificationStatus]}>{t(`verify.${u.verificationStatus}`)}</Badge>}</span></td>
                <td>{u.role !== 'admin' && <Button variant={u.isActive ? 'danger' : 'secondary'} size="sm" onClick={() => { m.reset(); setTarget(u); }}>{label(u)}</Button>}</td>
              </tr>
            ))}
          </Table>
        )}
      </Paged>
      <Dialog open={Boolean(target)} onOpenChange={() => setTarget(null)} title={t('admin.u.confirm', { action: label(target), name: target?.name })} description={t('admin.u.confirmText')}>
        <Textarea label={t('admin.u.reason')} value={reason} onChange={(e) => setReason(e.target.value)} error={fieldText(m.error?.fields?.reason)} />
        <div className="mt-5 flex justify-end gap-2"><Button variant="ghost" onClick={() => setTarget(null)}>{t('app.cancel')}</Button><Button variant={target?.isActive ? 'danger' : 'primary'} loading={m.isPending} onClick={() => m.mutate()}>{label(target)}</Button></div>
      </Dialog>
    </div>
  );
}
