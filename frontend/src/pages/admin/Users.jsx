import { useDeferredValue, useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Eye, Flag, Route, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { Input, Select } from '@/components/ui/form.jsx';
import { Sheet } from '@/components/ui/sheet.jsx';
import { Tabs } from '@/components/ui/tabs.jsx';
import { StatTile } from '@/components/charts/StatTile.jsx';
import { PageTitle } from '@/components/layout/PageTitle.jsx';
import { stagger } from '@/components/motion/index.jsx';
import { Paged, Table } from '@/features/admin/Paged.jsx';
import { Profile, StatusBadges } from '@/features/admin/Profile.jsx';
import { api } from '@/lib/api.js';

const STATES = { active: { active: 'true' }, inactive: { active: 'false' }, pending: { verification: 'pending' }, suspended: { verification: 'suspended' } };

/** One place to manage donors, NGOs and volunteers. */
export default function Users() {
  const { t } = useTranslation();
  const [q, setQ] = useState('');
  const [role, setRole] = useState('all');
  const [state, setState] = useState('');
  const [open, setOpen] = useState(null);
  const search = useDeferredValue(q);
  const { data: d } = useQuery({ queryKey: ['dashboard'], queryFn: () => api.get('/dashboard') });
  return (
    <div className="mx-auto max-w-6xl">
      <PageTitle title={t('admin.nav.users')} action={<Button asChild variant="outline"><Link to="/app/admin/preview"><Eye />{t('admin.preview.title')}</Link></Button>}>{t('admin.u.text')}</PageTitle>
      {d?.admin && (
        <motion.ul variants={stagger} initial="hidden" animate="show" className="mt-5 grid gap-3 sm:grid-cols-3 sm:gap-4">
          <StatTile icon={ShieldCheck} label={t('admin.pending')} value={d.admin.pendingVerifications} alert={d.admin.pendingVerifications > 0} to="/app/admin/verifications" />
          <StatTile icon={Flag} label={t('admin.complaints')} value={d.admin.openComplaints} alert={d.admin.openComplaints > 0} to="/app/admin/complaints" />
          <StatTile icon={Route} label={t('admin.activeNow')} value={d.activeCount} note={t('admin.u.reassign')} to="/app/donations" />
        </motion.ul>
      )}
      <div className="my-5 grid gap-3 sm:grid-cols-[1fr_14rem]">
        <Input label={t('admin.u.search')} type="search" value={q} onChange={(e) => setQ(e.target.value)} />
        <Select label={t('admin.u.status')} value={state} onChange={(e) => setState(e.target.value)}><option value="">{t('admin.u.any')}</option>{Object.keys(STATES).map((s) => <option key={s} value={s}>{t(`admin.u.states.${s}`)}</option>)}</Select>
      </div>
      <Tabs label={t('admin.u.role')} value={role} onChange={setRole} tabs={[['all', t('admin.u.everyone')], ...['donor', 'ngo', 'volunteer'].map((r) => [r, t(`map.board.${r}`)])]}>
        <Paged path="users" params={{ q: search, role: role === 'all' ? '' : role, ...STATES[state] }}>
          {(items) => (
            <Table label={t('admin.nav.users')} head={['name', 'role', 'trust', 'status', 'action'].map((k) => t(`admin.u.${k}`))}>
              {items.map((u) => (
                <tr key={u.id} className="transition-colors hover:bg-raised/60">
                  <td><button type="button" onClick={() => setOpen(u)} className="block text-left font-semibold underline-offset-4 hover:text-primary hover:underline">{u.name}</button><span className="text-sm text-muted">{[u.email, u.city].filter(Boolean).join(', ')}</span></td>
                  <td>{t(`admin.role.${u.role}`)}</td>
                  <td className="tabular">{u.role !== 'admin' && u.trustScore}</td>
                  <td><StatusBadges u={u} /></td>
                  <td><Button variant="secondary" size="sm" aria-label={t('admin.u.manageName', { name: u.name })} onClick={() => setOpen(u)}>{t(u.role === 'admin' ? 'admin.u.view' : 'admin.u.manage')}</Button></td>
                </tr>
              ))}
            </Table>
          )}
        </Paged>
      </Tabs>
      <Sheet open={Boolean(open)} onOpenChange={() => setOpen(null)} title={open?.name ?? ''} className="w-[min(32rem,94vw)]">
        <div className="-mx-5 flex-1 overflow-y-auto px-5 pb-4">{open && <Profile id={open.id} />}</div>
      </Sheet>
    </div>
  );
}
