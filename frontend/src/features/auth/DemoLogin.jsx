import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bike, HandPlatter, HeartHandshake } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { useAuth } from '@/features/auth/AuthContext.jsx';
import { DEMO_MODE } from '@/lib/config.js';
import { api } from '@/lib/api.js';
import { toastError } from '@/lib/errors.js';
import { publicQuery, publicRequest } from '@/lib/publicQuery.js';

const ICONS = { donor: HandPlatter, ngo: HeartHandshake, volunteer: Bike };

/** One-click login to the shared demo accounts. Hidden until the server says they exist. */
export function DemoLogin() {
  const { t } = useTranslation();
  const { start } = useAuth();
  const [busy, setBusy] = useState(null);
  const { data } = useQuery({ queryKey: ['auth', 'demo'], queryFn: () => api.get('/auth/demo', publicRequest), enabled: DEMO_MODE, staleTime: 300_000, ...publicQuery });
  if (!DEMO_MODE || !data?.roles.length) return null;
  const open = async (role) => {
    setBusy(role);
    try { await start(await api.post('/auth/demo', { role })); } catch (err) { toastError(err); setBusy(null); }
  };
  return (
    <section aria-labelledby="demo-title" className="mt-8 border-t border-line pt-6">
      <h2 id="demo-title" className="font-bold">{t('auth.demoTitle')}</h2>
      <p className="mt-1 text-sm text-muted">{t('auth.demoText')}</p>
      <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
        {data.roles.map((r) => { const Icon = ICONS[r]; return <Button key={r} type="button" variant="outline" className="px-3" loading={busy === r} disabled={Boolean(busy)} onClick={() => open(r)}><Icon />{t(`auth.demoRole.${r}`)}</Button>; })}
      </div>
    </section>
  );
}
