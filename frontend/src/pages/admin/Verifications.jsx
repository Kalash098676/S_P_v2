import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { Badge, Card } from '@/components/ui/card.jsx';
import { Dialog } from '@/components/ui/dialog.jsx';
import { Tabs } from '@/components/ui/tabs.jsx';
import { PageTitle } from '@/components/layout/PageTitle.jsx';
import { Paged } from '@/features/admin/Paged.jsx';
import { Review } from '@/features/admin/Review.jsx';
import { formatWhen } from '@/lib/format.js';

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
