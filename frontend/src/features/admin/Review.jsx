import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { Skeleton } from '@/components/ui/card.jsx';
import { Textarea } from '@/components/ui/form.jsx';
import { ErrorState } from '@/components/ui/states.jsx';
import { api } from '@/lib/api.js';
import { fieldText, toastError } from '@/lib/errors.js';
import { formatWhen } from '@/lib/format.js';

const VARIANT = { approve: 'primary', reinstate: 'primary', reject: 'danger', suspend: 'danger' };
const NEEDS_REASON = ['reject', 'suspend'];

/** Documents and history of one verification, with the decisions that fit its state. */
export function Review({ id, onClose }) {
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
