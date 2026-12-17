import { useState } from 'react';
import { Download } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { Card } from '@/components/ui/card.jsx';
import { Input } from '@/components/ui/form.jsx';
import { PageTitle } from '@/components/layout/PageTitle.jsx';
import { api } from '@/lib/api.js';
import { saveBlob } from '@/lib/download.js';
import { toastError } from '@/lib/errors.js';

export default function Reports() {
  const { t } = useTranslation();
  const [range, setRange] = useState({ from: '', to: '' });
  const [busy, setBusy] = useState('');
  const get = async (type) => {
    setBusy(type);
    const p = new URLSearchParams();
    if (range.from) p.set('from', new Date(`${range.from}T00:00`).toISOString());
    if (range.to) p.set('to', new Date(`${range.to}T23:59:59`).toISOString());
    try { saveBlob(await (await api.get(`/admin/reports/${type}.csv?${p}`, { raw: true })).blob(), `shareplate-${type}.csv`); } catch (e) { toastError(e); } finally { setBusy(''); }
  };
  return (
    <div className="mx-auto grid max-w-3xl gap-5">
      <PageTitle title={t('admin.nav.reports')}>{t('admin.r.text')}</PageTitle>
      <Card className="grid gap-5">
        <div className="grid gap-4 sm:grid-cols-2"><Input type="date" label={t('admin.r.from')} value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} /><Input type="date" label={t('admin.r.to')} value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} /></div>
        <ul className="divide-y divide-line">{['donations', 'impact', 'users', 'complaints', 'audit'].map((r) => <li key={r} className="flex items-center justify-between gap-3 py-3"><span className="font-semibold">{t(`admin.r.${r}`)}</span><Button variant="secondary" loading={busy === r} onClick={() => get(r)}><Download />{t('admin.r.download')}</Button></li>)}</ul>
      </Card>
    </div>
  );
}
