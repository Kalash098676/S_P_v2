import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { Card } from '@/components/ui/card.jsx';
import { FormError, Input } from '@/components/ui/form.jsx';
import { QueryState } from '@/components/ui/states.jsx';
import { PageTitle } from '@/components/layout/PageTitle.jsx';
import { useForm } from '@/hooks/useForm.js';
import { api } from '@/lib/api.js';

const MATCHING = ['ngoOfferMinutes', 'volunteerOfferMinutes', 'urgentMinutes', 'maxMatchRadiusKm'];
const IMPACT = ['co2ePerKg', 'waterLPerKg'];
const WEIGHTS = ['distance', 'time', 'capacity', 'trust'];

function SettingsForm({ initial }) {
  const { t } = useTranslation();
  const form = useForm({ ...initial, ...initial.weights }, async (v) => {
    const pick = (keys) => Object.fromEntries(keys.map((k) => [k, Number(v[k])]));
    await api.patch('/admin/settings', { ...pick([...MATCHING, ...IMPACT]), weights: pick(WEIGHTS) });
    toast.success(t('app.saved'));
  });
  const num = (k, label, step = 'any') => <Input key={k} type="number" step={step} min="0" label={label} {...form.bind(k)} />;
  return (
    <form onSubmit={form.submit} noValidate className="grid gap-5">
      <Card className="grid gap-5"><h2 className="text-lg font-bold">{t('admin.s.matching')}</h2>
        <div className="grid gap-5 sm:grid-cols-2">{MATCHING.map((k) => num(k, t(`admin.s.${k}`)))}</div>
        <fieldset><legend className="mb-3 font-semibold">{t('admin.s.weights')}</legend><div className="grid grid-cols-2 gap-5 sm:grid-cols-4">{WEIGHTS.map((k) => num(k, t(`offers.parts.${k}`), '0.05'))}</div></fieldset>
      </Card>
      <Card className="grid gap-5"><h2 className="text-lg font-bold">{t('admin.s.impact')}</h2><div className="grid gap-5 sm:grid-cols-2">{IMPACT.map((k) => num(k, t(`admin.s.${k}`)))}</div></Card>
      <FormError>{form.formError}</FormError>
      <Button type="submit" className="justify-self-start" loading={form.submitting}>{t('app.save')}</Button>
    </form>
  );
}

export default function Platform() {
  const { t } = useTranslation();
  const q = useQuery({ queryKey: ['admin', 'settings'], queryFn: () => api.get('/admin/settings').then((r) => r.settings), staleTime: 0 });
  return <div className="mx-auto grid max-w-3xl gap-5"><PageTitle title={t('admin.nav.platform')} /><QueryState query={q}>{(s) => <SettingsForm initial={s} />}</QueryState></div>;
}
