import { Link } from 'react-router';
import { motion } from 'framer-motion';
import { MapPin, Navigation2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { Badge } from '@/components/ui/card.jsx';
import { useNow } from '@/hooks/useNow.js';
import { formatLeft, formatWhen } from '@/lib/format.js';
import { FoodMark, FreshnessRing } from './bits.jsx';
import { DonationPhoto } from './DonationCard.jsx';

export function OfferCard({ offer, onAnswer, busy }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage;
  const { donation: d } = offer;
  const now = useNow(1000);
  const left = new Date(offer.expiresAt) - now;
  const share = Math.max(0, Math.min(1, left / Math.max(1, new Date(offer.expiresAt) - new Date(offer.createdAt))));
  return (
    <motion.li layout initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 60 }} transition={{ duration: 0.3 }} className="overflow-hidden rounded-card border border-line bg-surface shadow-card">
      <div aria-hidden="true" className="h-1.5 bg-raised"><div className="h-full origin-left bg-accent transition-transform duration-1000 ease-linear" style={{ transform: `scaleX(${share})` }} /></div>
      <div className="grid gap-5 p-5 sm:grid-cols-[9rem_1fr]">
        <DonationPhoto d={d} className="h-36 overflow-hidden rounded-control" />
        <div className="min-w-0">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap gap-2"><Badge tone="green">{t('offers.score', { n: offer.score })}</Badge><Badge tone="amber">{t('offers.answerIn', { time: formatLeft(left, lang) })}</Badge></div>
              <h2 className="mt-2 text-xl font-bold"><Link to={`/app/donations/${d.id}`} className="hover:underline">{d.title}</Link></h2>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 text-muted"><span>{t('donation.servings', { count: d.servings })}</span><span>{t('donation.kg', { n: d.quantityKg })}</span><FoodMark type={d.foodType} /></p>
            </div>
            <FreshnessRing createdAt={d.createdAt} expiresAt={d.expiresAt} size={68} />
          </div>
          <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <span className="flex items-center gap-1.5"><MapPin className="size-4 text-primary" />{t('donation.km', { n: offer.distanceKm })}</span>
            {d.dropTo && <span className="flex items-center gap-1.5"><Navigation2 className="size-4 text-primary" />{t('offers.to', { name: d.dropTo })}</span>}
            <span className="text-muted">{t('donation.form.pickupUntil')} {formatWhen(d.pickupUntil, lang)}</span>
          </p>
          <details className="mt-3 text-sm"><summary className="py-1 font-semibold text-primary">{t('offers.why')}</summary>
            <dl className="mt-2 grid max-w-sm gap-1.5">
              {Object.entries(offer.breakdown ?? {}).map(([k, n]) => (
                <div key={k} className="grid grid-cols-[6rem_1fr_2.5rem] items-center gap-3"><dt className="text-muted">{t(`offers.parts.${k}`)}</dt><dd className="contents"><span aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-raised"><span className="block h-full rounded-full bg-primary" style={{ width: `${n}%` }} /></span><span className="tabular text-right font-semibold">{n}</span></dd></div>
              ))}
            </dl>
          </details>
          <div className="mt-5 flex gap-3">
            <Button className="flex-1 sm:flex-none sm:px-10" disabled={busy || left <= 0} onClick={() => onAnswer(offer, 'accept')}>{t('offers.accept')}</Button>
            <Button variant="outline" disabled={busy || left <= 0} onClick={() => onAnswer(offer, 'decline')}>{t('offers.decline')}</Button>
          </div>
        </div>
      </div>
    </motion.li>
  );
}
