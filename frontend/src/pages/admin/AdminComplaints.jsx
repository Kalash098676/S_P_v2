import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { Badge, Card } from '@/components/ui/card.jsx';
import { Textarea } from '@/components/ui/form.jsx';
import { Tabs } from '@/components/ui/tabs.jsx';
import { PageTitle } from '@/components/layout/PageTitle.jsx';
import { Paged } from '@/features/admin/Paged.jsx';
import { api } from '@/lib/api.js';
import { fieldText, toastError } from '@/lib/errors.js';
import { formatWhen } from '@/lib/format.js';
import { COMPLAINT_TONE } from '@/pages/shared/Complaints.jsx';

function Item({ c }) {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const [resolution, setResolution] = useState('');
  const m = useMutation({
    mutationFn: (status) => api.patch(`/admin/complaints/${c.id}`, { status, resolution: resolution || undefined }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin'] }); qc.invalidateQueries({ queryKey: ['dashboard'] }); },
    onError: (e) => !e.fields && toastError(e),
  });
  const open = ['open', 'investigating'].includes(c.status);
  return (
    <Card className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold">{t(`complaint.categories.${c.category}`)}</h2><Badge tone={COMPLAINT_TONE[c.status]}>{t(`complaint.status.${c.status}`)}</Badge></div>
      <p className="text-sm text-muted">{t('admin.c.from', { name: c.raisedBy?.name })}{c.against && ` ${t('admin.c.about', { name: c.against.name })}`}, {formatWhen(c.createdAt, i18n.resolvedLanguage)}</p>
      <p>{c.description}</p>
      {c.evidence.length > 0 && <div className="flex gap-2">{c.evidence.map((e) => <a key={e} href={e} target="_blank" rel="noreferrer"><img src={e} alt={t('complaint.evidence')} className="size-24 rounded-control object-cover" /></a>)}</div>}
      {c.donation && <Link to={`/app/donations/${c.donation.id}`} className="justify-self-start font-semibold text-primary underline underline-offset-4">{t('admin.c.rescue')}: {c.donation.title}</Link>}
      {c.resolution && <p className="rounded-control bg-raised p-3">{c.resolution}</p>}
      {open && (
        <div className="grid gap-3 border-t border-line pt-4">
          <Textarea label={t('admin.c.resolution')} hint={c.against && t('admin.c.upholdHint')} value={resolution} onChange={(e) => setResolution(e.target.value)} error={fieldText(m.error?.fields?.resolution)} />
          <div className="flex flex-wrap gap-2">
            {c.status === 'open' && <Button variant="outline" disabled={m.isPending} onClick={() => m.mutate('investigating')}>{t('admin.c.investigate')}</Button>}
            <Button disabled={m.isPending} onClick={() => m.mutate('upheld')}>{t('admin.c.uphold')}</Button>
            <Button variant="ghost" disabled={m.isPending} onClick={() => m.mutate('dismissed')}>{t('admin.c.dismiss')}</Button>
          </div>
        </div>
      )}
    </Card>
  );
}

const STATUSES = ['open', 'investigating', 'upheld', 'dismissed'];

export default function AdminComplaints() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const status = STATUSES.includes(params.get('status')) ? params.get('status') : 'open';
  return (
    <div className="mx-auto max-w-4xl">
      <PageTitle title={t('admin.nav.complaints')} />
      <Tabs label={t('admin.u.status')} value={status} onChange={(s) => setParams({ status: s }, { replace: true })} tabs={STATUSES.map((s) => [s, t(`complaint.status.${s}`)])}>
        <Paged path="complaints" params={{ status }}>{(items) => <div className="grid gap-4">{items.map((c) => <Item key={c.id} c={c} />)}</div>}</Paged>
      </Tabs>
    </div>
  );
}
