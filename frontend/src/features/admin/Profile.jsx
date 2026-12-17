import { useState } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Repeat, ShieldCheck, UserCheck, UserX } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { Badge, Skeleton } from '@/components/ui/card.jsx';
import { Select, Textarea } from '@/components/ui/form.jsx';
import { QueryState } from '@/components/ui/states.jsx';
import { api } from '@/lib/api.js';
import { fieldText, toastError } from '@/lib/errors.js';
import { formatDate, formatWhen } from '@/lib/format.js';
import { formatNumber } from '@/lib/utils.js';
import { COMPLAINT_TONE } from '@/pages/shared/Complaints.jsx';
import { Review } from './Review.jsx';

export const TONE = { approved: 'green', pending: 'amber', rejected: 'red', suspended: 'red' };
export const StatusBadges = ({ u }) => {
  const { t } = useTranslation();
  return <span className="flex flex-wrap gap-1.5"><Badge tone={u.isActive ? 'green' : 'red'}>{t(u.isActive ? 'admin.u.active' : 'admin.u.inactive')}</Badge>{u.verificationStatus !== 'none' && <Badge tone={TONE[u.verificationStatus]}>{t(`verify.${u.verificationStatus}`)}</Badge>}</span>;
};
const link = 'font-semibold underline-offset-4 hover:text-primary hover:underline';

function Section({ title, items, children }) {
  if (!items.length) return null;
  return <section><h3 className="mb-1 font-bold">{title}</h3><ul className="divide-y divide-line text-sm">{items.map(children)}</ul></section>;
}

/** One question with a reason, used for switching an account off and for changing its role. */
function Ask({ u, kind, onDone }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [reason, setReason] = useState('');
  const [role, setRole] = useState(['donor', 'ngo', 'volunteer'].find((r) => r !== u.role));
  const m = useMutation({
    mutationFn: () => (kind === 'role' ? api.patch(`/admin/users/${u.id}/role`, { role, reason }) : api.patch(`/admin/users/${u.id}/status`, { isActive: !u.isActive, reason })),
    onSuccess: () => { toast.success(t('admin.u.saved')); qc.invalidateQueries({ queryKey: ['admin'] }); qc.invalidateQueries({ queryKey: ['dashboard'] }); onDone(); },
    onError: (e) => !e.fields && toastError(e),
  });
  const text = t(kind === 'role' ? 'admin.u.roleText' : u.isActive ? 'admin.u.suspendText' : 'admin.u.activateText');
  return (
    <form className="grid gap-4 rounded-card border border-line bg-raised/60 p-4" onSubmit={(e) => { e.preventDefault(); m.mutate(); }}>
      <p className="text-sm">{text} <span className="text-muted">{t('admin.u.confirmText')}</span></p>
      {kind === 'role' && <Select label={t('admin.u.newRole')} value={role} onChange={(e) => setRole(e.target.value)}>{['donor', 'ngo', 'volunteer'].filter((r) => r !== u.role).map((r) => <option key={r} value={r}>{t(`admin.role.${r}`)}</option>)}</Select>}
      <Textarea autoFocus rows={2} label={t('admin.u.reason')} value={reason} onChange={(e) => setReason(e.target.value)} error={fieldText(m.error?.fields?.reason)} />
      <div className="flex justify-end gap-2"><Button variant="ghost" onClick={onDone}>{t('app.cancel')}</Button>
        <Button type="submit" variant={kind === 'status' && u.isActive ? 'danger' : 'primary'} loading={m.isPending}>{t(kind === 'role' ? 'admin.u.changeRole' : u.isActive ? 'admin.u.deactivate' : 'admin.u.activate')}</Button></div>
    </form>
  );
}

/** Everything about one member, with every action an admin can take. */
export function Profile({ id }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage;
  const [mode, setMode] = useState(null);
  const q = useQuery({ queryKey: ['admin', 'user', id], queryFn: () => api.get(`/admin/users/${id}`), gcTime: 0 });
  const n = (x) => formatNumber(x, lang);
  return (
    <QueryState query={q} skeleton={<div className="grid gap-4"><Skeleton className="h-20" /><Skeleton className="h-24" /><Skeleton className="h-40" /></div>}>
      {({ user: u, totals, rescues = [], reports = [], trust = [], log = [] }) => {
        const facts = [['admin.u.role', t(`admin.role.${u.role}`)], ['auth.name', u.contact !== u.name && u.contact], ['auth.email', u.email], ['admin.u.phone', u.phone], ['auth.city', u.city], ['admin.u.joined', formatDate(u.createdAt, lang)], ['admin.u.capacity', u.capacity && n(u.capacity)]];
        const numbers = totals && [['dash.rescues', totals.rescues], ['dash.meals', totals.meals], ['admin.u.trust', u.trustScore]];
        return (
          <div className="grid gap-6">
            <StatusBadges u={u} />
            <dl className="grid grid-cols-2 gap-3 text-sm">{facts.filter(([, v]) => v).map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-muted">{t(k)}</dt><dd className="font-semibold break-words">{v}</dd></div>)}</dl>
            {numbers && <dl className="grid grid-cols-3 gap-2">{numbers.map(([k, v]) => <div key={k} className="flex flex-col-reverse rounded-control bg-soft px-3 py-2.5"><dt className="text-xs text-muted">{t(k)}</dt><dd className="tabular font-display text-xl font-extrabold">{n(v)}</dd></div>)}</dl>}
            {u.role !== 'admin' && (mode === 'verify' ? <Review id={u.verificationId} onClose={() => setMode(null)} /> : mode ? <Ask key={mode} u={u} kind={mode} onDone={() => setMode(null)} /> : (
              <div className="grid gap-2 sm:grid-cols-2">
                {u.verificationId && <Button variant={u.verificationStatus === 'pending' ? 'primary' : 'outline'} className="sm:col-span-2" onClick={() => setMode('verify')}><ShieldCheck />{t('admin.u.verification')}</Button>}
                <Button variant="outline" onClick={() => setMode('role')}><Repeat />{t('admin.u.changeRole')}</Button>
                <Button variant={u.isActive ? 'danger' : 'secondary'} onClick={() => setMode('status')}>{u.isActive ? <UserX /> : <UserCheck />}{t(u.isActive ? 'admin.u.deactivate' : 'admin.u.activate')}</Button>
              </div>
            ))}
            <Section title={t('admin.u.rescues')} items={rescues}>{(d) => <li key={d.id} className="flex items-center justify-between gap-3 py-2.5"><span className="min-w-0"><Link to={`/app/donations/${d.id}`} className={link}>{d.title}</Link><span className="block text-muted">{[t('donation.servings', { count: d.servings }), formatWhen(d.at, lang)].join(', ')}</span></span><Badge className="shrink-0">{t(`donation.step.${d.status}`)}</Badge></li>}</Section>
            <Section title={t('admin.nav.complaints')} items={reports}>{(c) => <li key={c.id} className="flex items-center justify-between gap-3 py-2.5"><span><Link to={`/app/admin/complaints?status=${c.status}`} className={link}>{t(`complaint.categories.${c.category}`)}</Link><span className="block text-muted">{t(c.against ? 'admin.u.against' : 'admin.u.raised')}, {formatWhen(c.at, lang)}</span></span><Badge tone={COMPLAINT_TONE[c.status]} className="shrink-0">{t(`complaint.status.${c.status}`)}</Badge></li>}</Section>
            <Section title={t('impact.trust.history')} items={trust}>{(e, i) => <li key={i} className="flex justify-between gap-3 py-2.5"><span>{t(`impact.trust.reason.${e.reason}`)}<span className="block text-muted">{formatWhen(e.at, lang)}</span></span><span className="tabular font-bold">{e.delta > 0 ? '+' : '−'}{Math.abs(e.delta)}</span></li>}</Section>
            <Section title={t('admin.u.log')} items={log}>{(a, i) => <li key={i} className="py-2.5"><span className="font-semibold">{t(`admin.action.${a.action.replace('.', '_')}`, { defaultValue: a.action })}</span><span className="block text-muted">{[a.admin, formatWhen(a.at, lang), a.reason].filter(Boolean).join(', ')}</span></li>}</Section>
          </div>
        );
      }}
    </QueryState>
  );
}
