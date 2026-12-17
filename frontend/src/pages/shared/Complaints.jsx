import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { Badge, Card } from '@/components/ui/card.jsx';
import { FormError, Select, Textarea } from '@/components/ui/form.jsx';
import { QueryState } from '@/components/ui/states.jsx';
import { PageTitle } from '@/components/layout/PageTitle.jsx';
import { useAuth } from '@/features/auth/AuthContext.jsx';
import { PhotoUploader } from '@/features/donations/PhotoUploader.jsx';
import { compact, useForm } from '@/hooks/useForm.js';
import { api } from '@/lib/api.js';
import { formatWhen } from '@/lib/format.js';

const CATEGORIES = ['food_quality', 'no_show', 'behaviour', 'wrong_info', 'other'];
export const COMPLAINT_TONE = { open: 'amber', investigating: 'amber', upheld: 'green', dismissed: 'neutral' };

export default function Complaints() {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage;
  const { user } = useAuth();
  const qc = useQueryClient();
  const recent = useQuery({ queryKey: ['donations', 'recent'], queryFn: () => api.get('/donations?limit=30') });
  const mine = useQuery({ queryKey: ['complaints'], queryFn: () => api.get('/complaints') });
  const blank = { donationId: '', against: '', category: '', description: '', evidence: [] };
  const form = useForm(blank, async (v) => {
    await api.post('/complaints', compact(v));
    form.setValues(blank);
    qc.invalidateQueries({ queryKey: ['complaints'] });
    toast.success(t('complaint.sent'));
  });
  const chosen = recent.data?.donations.find((d) => d.id === form.values.donationId);
  const others = chosen ? ['donor', 'ngo', 'volunteer'].filter((r) => r !== user.role && chosen[r]) : [];
  return (
    <div className="mx-auto grid max-w-3xl gap-5">
      <PageTitle title={t('complaint.title')}>{t('complaint.text')}</PageTitle>
      <Card>
        <form onSubmit={form.submit} noValidate className="grid gap-5">
          <Select label={t('complaint.donation')} {...form.bind('donationId')} onChange={(e) => form.setValues((v) => ({ ...v, donationId: e.target.value, against: '' }))}>
            <option value="">{t('complaint.general')}</option>
            {recent.data?.donations.map((d) => <option key={d.id} value={d.id}>{d.title}, {formatWhen(d.createdAt, lang)}</option>)}
          </Select>
          {others.length > 0 && <Select label={t('complaint.against')} {...form.bind('against')}><option value="">{t('complaint.nobody')}</option>{others.map((r) => <option key={r} value={r}>{chosen[r]} ({t(`admin.role.${r}`)})</option>)}</Select>}
          <Select label={t('complaint.category')} {...form.bind('category')}><option value="" disabled>–</option>{CATEGORIES.map((c) => <option key={c} value={c}>{t(`complaint.categories.${c}`)}</option>)}</Select>
          <Textarea label={t('complaint.description')} rows={5} maxLength={1500} {...form.bind('description')} />
          <PhotoUploader label={`${t('complaint.evidence')} (${t('app.optional')})`} max={4} value={form.values.evidence} onChange={(v) => form.set('evidence', v)} />
          <FormError>{form.formError}</FormError>
          <Button type="submit" className="justify-self-start" loading={form.submitting}>{t('complaint.send')}</Button>
        </form>
      </Card>
      <h2 className="mt-3 text-lg font-bold">{t('complaint.mine')}</h2>
      <QueryState query={mine}>
        {({ complaints }) => (complaints.length ? complaints.map((c) => (
          <Card key={c.id}><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold">{t(`complaint.categories.${c.category}`)}</h3><Badge tone={COMPLAINT_TONE[c.status]}>{t(`complaint.status.${c.status}`)}</Badge></div>
            <p className="mt-1 text-sm text-muted">{[c.donation?.title, formatWhen(c.createdAt, lang)].filter(Boolean).join(', ')}</p><p className="mt-2">{c.description}</p>
            {c.resolution && <p className="mt-3 rounded-control bg-raised p-3"><strong>{t('complaint.decision')}:</strong> {c.resolution}</p>}
          </Card>
        )) : <p className="text-muted">{t('complaint.empty')}</p>)}
      </QueryState>
    </div>
  );
}
