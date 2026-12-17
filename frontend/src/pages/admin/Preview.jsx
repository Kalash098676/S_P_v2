import { useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Eye } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { Card } from '@/components/ui/card.jsx';
import { Switch } from '@/components/ui/form.jsx';
import { QueryState } from '@/components/ui/states.jsx';
import { Tabs } from '@/components/ui/tabs.jsx';
import { PageTitle } from '@/components/layout/PageTitle.jsx';
import { DashboardSkeleton, DashboardView, DonorHero } from '@/features/dashboard/DashboardView.jsx';
import { api } from '@/lib/api.js';

const ROLES = ['donor', 'ngo', 'volunteer'];

/** An admin sees a role's dashboard with everyone of that role added together. Nobody is signed in as anyone. */
export default function Preview() {
  const { t } = useTranslation();
  const p = (k, o) => t(`admin.preview.${k}`, o);
  const [params, setParams] = useSearchParams();
  const role = ROLES.includes(params.get('role')) ? params.get('role') : 'donor';
  const q = useQuery({ queryKey: ['admin', 'preview', role], queryFn: () => api.get(`/admin/preview/${role}`).then((r) => r.preview) });
  /** Stops every link and button before it does anything, for mouse and keyboard alike. Opening a table is fine. */
  const readOnly = (e) => {
    if (!e.target.closest('a, button')) return;
    e.preventDefault();
    e.stopPropagation();
    toast(p('blocked'), { id: 'preview' });
  };
  return (
    <div className="mx-auto max-w-6xl">
      <PageTitle title={p('title')}>{p('text')}</PageTitle>
      <div className="mt-5"><Tabs label={p('title')} value={role} onChange={(r) => setParams({ role: r }, { replace: true })} tabs={ROLES.map((r) => [r, t(`admin.role.${r}`)])}>
        <div className="rounded-[1.75rem] border-2 border-dashed border-need/60 p-3 sm:p-5">
          <p role="note" className="mb-5 flex items-start gap-3 rounded-control bg-need/12 px-4 py-3 text-sm font-semibold text-need-ink"><Eye aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
            <span>{p('mark', { role: t(`admin.role.${role}`) })}{q.data && <span className="block font-normal">{p('members', { count: q.data.members })}</span>}</span></p>
          <div onClickCapture={readOnly} className="grid gap-6">
            {role === 'donor' && <DonorHero />}
            {role === 'volunteer' && <Card><Switch label={t('offers.available')} hint={t('offers.availableHint')} checked disabled onChange={() => {}} /></Card>}
            <QueryState query={q} skeleton={<DashboardSkeleton />}>{(d) => <DashboardView key={role} d={d} role={role} preview />}</QueryState>
          </div>
        </div>
      </Tabs></div>
    </div>
  );
}
