import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { CircleX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { Card, Skeleton } from '@/components/ui/card.jsx';
import { Input } from '@/components/ui/form.jsx';
import { ErrorState } from '@/components/ui/states.jsx';
import { PageTitle } from '@/components/layout/PageTitle.jsx';
import { SuccessCheck } from '@/components/motion/SuccessCheck.jsx';
import { api } from '@/lib/api.js';
import { formatDate } from '@/lib/format.js';
import { formatNumber } from '@/lib/utils.js';

function Result({ id }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage;
  const q = useQuery({ queryKey: ['certificate', id], queryFn: () => api.get(`/public/certificates/${encodeURIComponent(id)}`).then((r) => r.certificate), retry: false });
  if (q.isPending) return <Skeleton className="h-64" />;
  if (q.isError && ![400, 404].includes(q.error.status)) return <ErrorState error={q.error} onRetry={q.refetch} />;
  if (q.isError) return <Card role="alert" className="flex gap-4"><CircleX className="size-10 shrink-0 text-danger" /><div><h2 className="text-xl font-bold">{t('impact.check.invalid')}</h2><p className="text-muted">{t('impact.check.invalidText')}</p></div></Card>;
  const c = q.data;
  const n = (x, d) => formatNumber(x, lang, d);
  const facts = [['impact.check.meals', n(c.meals)], ['impact.cert.food', t('impact.cert.kg', { n: n(c.kg, 1) })], ['impact.cert.co2', t('impact.cert.kg', { n: n(c.co2eKg, 1) })], ['impact.check.date', formatDate(c.at, lang)], ['admin.role.donor', c.donor], ['admin.role.ngo', c.ngo], ['admin.role.volunteer', c.volunteer], ['impact.check.city', c.city]].filter(([, v]) => v);
  return (
    <Card className="grid gap-6" role="status">
      <div className="flex items-center gap-4"><SuccessCheck className="size-14 shrink-0" /><div><h2 className="text-xl font-bold">{t('impact.check.valid')}</h2><p className="tabular text-muted">{c.id}</p></div></div>
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">{facts.map(([k, v]) => <div key={k}><dt className="text-sm text-muted">{t(k)}</dt><dd className="font-bold break-words">{v}</dd></div>)}</dl>
    </Card>
  );
}

export default function CertificateCheck() {
  const { t } = useTranslation();
  const { id } = useParams();
  const nav = useNavigate();
  const [v, setV] = useState(id ?? '');
  return (
    <div className="container-page grid max-w-3xl gap-6 pt-10">
      <PageTitle title={t('impact.check.title')}>{t('impact.check.text')}</PageTitle>
      <form className="flex items-end gap-3" onSubmit={(e) => { e.preventDefault(); if (v.trim()) nav(`/certificate/${encodeURIComponent(v.trim().toUpperCase())}`); }}>
        <Input label={t('impact.check.number')} placeholder="SP-0123456789AB" value={v} onChange={(e) => setV(e.target.value)} className="flex-1" autoCapitalize="characters" spellCheck={false} />
        <Button type="submit" className="h-12">{t('impact.check.go')}</Button>
      </form>
      {id && <Result key={id} id={id} />}
    </div>
  );
}
