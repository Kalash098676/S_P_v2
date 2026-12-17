import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BadgeCheck, Clock3, FileText, LoaderCircle, ShieldX, Upload } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button, buttonVariants } from '@/components/ui/button.jsx';
import { Card } from '@/components/ui/card.jsx';
import { FormError, Input, Select } from '@/components/ui/form.jsx';
import { QueryState } from '@/components/ui/states.jsx';
import { PageTitle } from '@/components/layout/PageTitle.jsx';
import { useAuth } from '@/features/auth/AuthContext.jsx';
import { shrink } from '@/features/donations/PhotoUploader.jsx';
import { compact, useForm } from '@/hooks/useForm.js';
import { api } from '@/lib/api.js';
import { toastError } from '@/lib/errors.js';
import { formatWhen } from '@/lib/format.js';
import { cn } from '@/lib/utils.js';

const LABELS = { ngo: ['registration', 'identity', 'address', 'other'], volunteer: ['identity', 'licence', 'address', 'other'] };
const ICON = { approved: BadgeCheck, pending: Clock3, none: FileText, rejected: ShieldX, suspended: ShieldX };

function SubmitForm({ onDone }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const labels = LABELS[user.role];
  const [label, setLabel] = useState(labels[0]);
  const [busy, setBusy] = useState(false);
  const form = useForm({ documents: [], registrationNo: user.ngo?.registrationNo ?? '' }, async (v) => {
    await api.post('/verification', compact({ registrationNo: v.registrationNo, documents: v.documents.map(({ label: l, ticket }) => ({ label: l, ticket })) }));
    onDone();
  });
  const { documents } = form.values;
  const add = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      const body = new FormData();
      body.append('file', await shrink(file, 2400));
      const { ticket } = await api.post('/uploads/document', body);
      form.set('documents', [...documents, { label, ticket, name: file.name }]);
      setLabel(labels.find((l) => l !== label && !documents.some((d) => d.label === l)) ?? 'other');
    } catch (err) { toastError(err); } finally { setBusy(false); }
  };
  return (
    <Card>
      <form onSubmit={form.submit} noValidate className="grid gap-5">
        {user.role === 'ngo' && <Input label={t('app.settings.regNo')} {...form.bind('registrationNo')} />}
        <div className="grid gap-3">
          <h2 className="font-bold">{t('verify.docs')}</h2>
          <p className="text-sm text-muted">{t('verify.docsHint')}</p>
          {documents.length > 0 && (
            <ul className="divide-y divide-line rounded-control border border-line">
              {documents.map((d, i) => <li key={d.ticket} className="flex items-center gap-3 p-3"><FileText className="size-5 text-primary" /><span className="min-w-0 flex-1"><span className="block font-semibold">{t(`verify.label.${d.label}`)}</span><span className="block truncate text-sm text-muted">{d.name}</span></span><Button variant="ghost" size="sm" onClick={() => form.set('documents', documents.filter((_, n) => n !== i))}>{t('verify.remove')}</Button></li>)}
            </ul>
          )}
          {documents.length < 5 && (
            <div className="flex flex-wrap items-end gap-3">
              <Select label={t('verify.kind')} value={label} onChange={(e) => setLabel(e.target.value)} className="min-w-56 flex-1">{labels.map((l) => <option key={l} value={l}>{t(`verify.label.${l}`)}</option>)}</Select>
              <label className={cn(buttonVariants({ variant: 'secondary' }), 'h-12 cursor-pointer focus-within:outline-3 focus-within:outline-accent')}>
                {busy ? <LoaderCircle className="animate-spin" /> : <Upload />}{t(busy ? 'common.loading' : 'verify.add')}
                <input type="file" name="document" accept="application/pdf,image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={add} />
              </label>
            </div>
          )}
        </div>
        <FormError>{form.formError}</FormError>
        <Button type="submit" size="lg" loading={form.submitting} disabled={!documents.length}>{t('verify.submit')}</Button>
      </form>
    </Card>
  );
}

export default function Verification() {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const { refresh } = useAuth();
  const q = useQuery({ queryKey: ['verification'], queryFn: () => api.get('/verification/me').then((r) => r.verification) });
  const done = () => { qc.invalidateQueries({ queryKey: ['verification'] }); refresh(); };
  return (
    <div className="mx-auto grid max-w-3xl gap-5">
      <PageTitle title={t('verify.title')}>{t('verify.why')}</PageTitle>
      <QueryState query={q}>
        {(v) => {
          const Icon = ICON[v.status];
          const bad = ['rejected', 'suspended'].includes(v.status);
          const key = v.status === 'rejected' ? (v.canSubmit ? 'again' : v.why) : v.status;
          return (
            <>
              <Card className="flex gap-4">
                <span className={cn('grid size-12 shrink-0 place-items-center rounded-full', bad ? 'bg-danger-soft text-danger' : v.status === 'approved' ? 'bg-soft text-primary' : 'bg-accent-soft text-accent-ink')}><Icon className="size-6" /></span>
                <div><h2 className="text-xl font-bold">{t(`verify.${v.status}`)}</h2><p className="text-muted">{t(`verify.text.${key}`, { left: v.rejectionsLeft, when: v.canResubmitAt && formatWhen(v.canResubmitAt, i18n.resolvedLanguage) })}</p>
                  {bad && v.reason && <p className="mt-3 rounded-control bg-danger-soft p-3 text-danger"><strong>{t('verify.reason')}:</strong> {v.reason}</p>}
                </div>
              </Card>
              {v.canSubmit && <SubmitForm onDone={done} />}
            </>
          );
        }}
      </QueryState>
    </div>
  );
}
