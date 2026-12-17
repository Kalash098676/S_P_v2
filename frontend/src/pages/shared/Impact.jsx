import { useState } from 'react';
import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { FileDown, ImageDown, Share2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { Card } from '@/components/ui/card.jsx';
import { EmptyState } from '@/components/ui/empty.jsx';
import { QueryState } from '@/components/ui/states.jsx';
import { StatTile } from '@/components/charts/StatTile.jsx';
import { PageTitle } from '@/components/layout/PageTitle.jsx';
import { stagger } from '@/components/motion/index.jsx';
import { Badges } from '@/features/impact/Badges.jsx';
import { api } from '@/lib/api.js';
import { saveBlob } from '@/lib/download.js';
import { toastError } from '@/lib/errors.js';
import { formatDate } from '@/lib/format.js';
import { formatNumber } from '@/lib/utils.js';

function Certificate({ r }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage;
  const [busy, setBusy] = useState('');
  const make = (kind) => async () => {
    setBusy(kind);
    try {
      const [{ certificate: c }, lib] = await Promise.all([api.get(`/impact/certificates/${r.certificateId}`), import('@/features/impact/certificate.js')]);
      const n = (x, d) => formatNumber(x, lang, d);
      const link = `${window.location.origin}/certificate/${c.certificateId}`;
      const canvas = await lib.drawCertificate({
        heading: t('impact.cert.heading'), to: t('impact.cert.to'), name: c.name, food: [c.title, c.city].filter(Boolean).join(', '), id: c.certificateId, scan: t('impact.cert.scan'),
        line: t('impact.cert.line', { n: n(c.meals), date: formatDate(c.at, lang) }),
        stats: [[t('impact.cert.food'), t('impact.cert.kg', { n: n(c.kg, 1) })], [t('impact.cert.co2'), t('impact.cert.kg', { n: n(c.co2eKg, 1) })], [t('impact.cert.water'), t('impact.cert.litre', { n: n(c.waterL) })]],
      }, link);
      const name = `shareplate-${c.certificateId}`;
      if (kind === 'pdf') return saveBlob(await lib.canvasPdf(canvas), `${name}.pdf`);
      const png = await lib.canvasBlob(canvas);
      if (kind === 'png') return saveBlob(png, `${name}.png`);
      return await navigator.share({ files: [new File([png], `${name}.png`, { type: 'image/png' })], url: link }).catch((e) => { if (e.name !== 'AbortError') throw e; });
    } catch (e) { return toastError(e); } finally { setBusy(''); }
  };
  const canShare = typeof navigator.canShare === 'function' && navigator.canShare({ files: [new File([''], 'a.png', { type: 'image/png' })] });
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3.5">
      <div className="min-w-48 flex-1"><p className="font-bold">{r.title}</p><p className="text-sm text-muted">{t('map.board.meals', { n: formatNumber(r.meals, lang) })}, {formatDate(r.at, lang)}</p></div>
      <div className="flex gap-1.5">
        {canShare && <Button variant="ghost" size="sm" loading={busy === 'share'} onClick={make('share')}><Share2 />{t('impact.share')}</Button>}
        <Button variant="secondary" size="sm" loading={busy === 'png'} onClick={make('png')}><ImageDown />{t('impact.image')}</Button>
        <Button variant="secondary" size="sm" loading={busy === 'pdf'} onClick={make('pdf')}><FileDown />PDF</Button>
      </div>
    </li>
  );
}

export default function Impact() {
  const { t } = useTranslation();
  const me = useQuery({ queryKey: ['impact', 'me'], queryFn: () => api.get('/impact/me') });
  const badges = useQuery({ queryKey: ['impact', 'badges'], queryFn: () => api.get('/impact/badges').then((r) => r.badges) });
  return (
    <div className="mx-auto grid max-w-6xl gap-6">
      <PageTitle title={t('impact.title')} />
      <QueryState query={me}>
        {(d) => (
          <>
            {d.total.meals > 0 ? <div><motion.ul variants={stagger} initial="hidden" animate="show" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
              <StatTile label={t('dash.meals')} value={d.total.meals} />
              <StatTile label={t('dash.kg')} value={d.total.kg} digits={1} />
              <StatTile label={t('dash.co2')} value={d.total.co2eKg} digits={1} />
              <StatTile label={t('impact.water')} value={d.total.waterL} />
            </motion.ul><p className="mt-2 text-sm text-muted">{t('impact.note')}</p></div> : <EmptyState title={t('impact.empty')} />}
            <section aria-labelledby="badges"><h2 id="badges" className="mb-4 text-lg font-bold">{t('impact.badges')}</h2><QueryState query={badges}>{(b) => <Badges badges={b} />}</QueryState></section>
            {d.records.length > 0 && <section aria-labelledby="certs"><h2 id="certs" className="text-lg font-bold">{t('impact.certs')}</h2><p className="mb-3 text-muted">{t('impact.certsText')}</p>
              <Card className="py-2 sm:py-2"><ul className="divide-y divide-line">{d.records.map((r) => <Certificate key={r.certificateId} r={r} />)}</ul></Card>
            </section>}
          </>
        )}
      </QueryState>
    </div>
  );
}
