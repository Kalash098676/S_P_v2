import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { Badge, Card, Skeleton } from '@/components/ui/card.jsx';
import { Dialog } from '@/components/ui/dialog.jsx';
import { Textarea } from '@/components/ui/form.jsx';
import { ErrorState } from '@/components/ui/states.jsx';
import { Tabs } from '@/components/ui/tabs.jsx';
import { PageTitle } from '@/components/layout/PageTitle.jsx';
import { Paged } from '@/features/admin/Paged.jsx';
import { api } from '@/lib/api.js';
import { fieldText, toastError } from '@/lib/errors.js';
import { formatWhen } from '@/lib/format.js';

const VARIANT = { approve: 'primary', reinstate: 'primary', reject: 'danger', suspend: 'danger' };
const NEEDS_REASON = ['reject', 'suspend'];

function Review({ id, onClose }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage;
  const qc = useQueryClient();
  const [asking, setAsking] = useState(null);
  const [reason, setReason] = useState('');
  const q = useQuery({ queryKey: ['admin', 'verification', id], queryFn: () => api.get(`/admin/verifications/${id}`).then((r) => r.verification), gcTime: 0 });
  const act = useMutation({
    mutationFn: (action) => api.post(`/admin/verifications/${id}/${action}`, NEEDS_REASON.includes(action) ? { reason } : {}),
    onSuccess: () => { toast.success(t('admin.v.done')); qc.invalidateQueries({ queryKey: ['admin'] }); qc.invalidateQueries({ queryKey: ['dashboard'] }); onClose(); },
    onError: (e) => !e.fields && toastError(e),
  });
  if (q.isError) return <ErrorState error={q.error} onRetry={q.refetch} />;
  if (!q.data) return <Skeleton className="h-56" />;
  const v = q.data;
  return (
    <div className="grid gap-5">
      <dl className="grid grid-cols-2 gap-3 text-sm">
        {[['auth.name', v.user.contact], ['auth.email', v.user.email], ['auth.city', v.user.city], ['app.settings.regNo', v.user.registrationNo]].filter(([, x]) => x).map(([k, x]) => <div key={k} className="min-w-0"><dt className="text-muted">{t(k)}</dt><dd className="font-semibold break-words">{x}</dd></div>)}
      </dl>
      <div><h3 className="mb-2 font-bold">{t('verify.docs')}</h3>
        {v.documents.length ? <><ul className="grid gap-2">{v.documents.map((d) => <li key={d.url}><Button asChild variant="outline" className="w-full justify-between"><a href={d.url} target="_blank" rel="noreferrer">{t('admin.v.openDoc', { label: t(`verify.label.${d.label}`) })}<ExternalLink /></a></Button></li>)}</ul><p className="mt-2 text-sm text-muted">{t('admin.v.links')}</p></> : <p className="text-muted">{t('admin.v.noDocs')}</p>}
      </div>
      <details className="text-sm"><summary className="py-1 font-semibold">{t('admin.v.history')}</summary><ul className="mt-2 grid gap-2">{v.history.map((h) => <li key={h.at}><strong>{t(`verify.${h.status}`)}</strong>, {formatWhen(h.at, lang)}{h.by?.name && `, ${h.by.name}`}{h.reason && <span className="block text-muted">{h.reason}</span>}</li>)}</ul></details>
      {asking && <Textarea autoFocus label={t('admin.v.reason')} value={reason} onChange={(e) => setReason(e.target.value)} error={fieldText(act.error?.fields?.reason)} />}
      <div className="flex flex-wrap justify-end gap-2">
        {(asking ? [asking] : v.actions).map((a) => (
          <Button key={a} variant={VARIANT[a]} loading={act.isPending} onClick={() => (NEEDS_REASON.includes(a) && !asking ? setAsking(a) : act.mutate(a))}>{t(`admin.v.${a}`)}</Button>
        ))}
      </div>
    </div>
  );
}

export default function Verifications() {
  const { t, i18n } = useTranslation();
  const [status, setStatus] = useState('pending');
  const [open, setOpen] = useState(null);
  return (
    <div className="mx-auto max-w-5xl">
      <PageTitle title={t('admin.nav.verifications')} />
      <Tabs label={t('admin.u.status')} value={status} onChange={setStatus} tabs={['pending', 'approved', 'rejected', 'suspended'].map((s) => [s, t(`verify.${s}`)])}>
        <Paged path="verifications" params={{ status }}>
          {(items) => (
            <ul className="grid gap-3">{items.map((v) => (
              <li key={v.id}><Card className="flex flex-wrap items-center gap-4">
                <div className="min-w-52 flex-1"><p className="flex flex-wrap items-center gap-2 text-lg font-bold">{v.user.name}<Badge>{t(`admin.role.${v.user.role}`)}</Badge></p>
                  <p className="text-sm text-muted">{[v.user.city, v.submittedAt && t('admin.v.submitted', { when: formatWhen(v.submittedAt, i18n.resolvedLanguage) }), v.rejectionCount > 0 && t('admin.v.rejections', { n: v.rejectionCount })].filter(Boolean).join(', ')}</p>
                  {v.reason && <p className="mt-1 text-sm">{v.reason}</p>}</div>
                <Button variant="secondary" onClick={() => setOpen(v)}>{t('admin.v.review')}</Button>
              </Card></li>
            ))}</ul>
          )}
        </Paged>
      </Tabs>
      <Dialog open={Boolean(open)} onOpenChange={() => setOpen(null)} title={open?.user.name ?? ''}>{open && <Review id={open.id} onClose={() => setOpen(null)} />}</Dialog>
    </div>
  );
}
