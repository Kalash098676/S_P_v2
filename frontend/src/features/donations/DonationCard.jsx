import { Link } from 'react-router';
import { motion } from 'framer-motion';
import { Soup } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { staggerItem } from '@/components/motion/index.jsx';
import { formatWhen } from '@/lib/format.js';
import { FINISHED, FoodMark, FreshnessRing, StatusBadge } from './bits.jsx';

export const photoUrl = (url, width) => url?.replace('/image/upload/', `/image/upload/f_auto,q_auto,c_fill,w_${width}/`);

/** The photo shares a layoutId with the detail page, so it morphs into place. */
export function DonationPhoto({ d, className, width = 480 }) {
  return (
    <motion.div layoutId={`photo-${d.id}`} className={className} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}>
      {d.photos?.[0]
        ? <img src={photoUrl(d.photos[0], width)} alt="" loading="lazy" className="size-full object-cover" />
        : <div className="grid size-full place-items-center bg-accent-soft text-accent-ink"><Soup className="size-9" strokeWidth={1.6} /></div>}
    </motion.div>
  );
}

export function DonationCard({ d }) {
  const { t, i18n } = useTranslation();
  const done = FINISHED.includes(d.status);
  const who = d.ngo ?? d.fridge;
  return (
    <motion.li variants={staggerItem}>
      <Link to={`/app/donations/${d.id}`} state={{ card: d }} className="group flex gap-4 rounded-card border border-line bg-surface p-3.5 shadow-card transition-transform duration-200 hover:-translate-y-0.5">
        <DonationPhoto d={d} className="size-24 shrink-0 overflow-hidden rounded-control" width={240} />
        <div className="min-w-0 flex-1 py-0.5">
          <div className="flex flex-wrap items-center gap-2"><StatusBadge status={d.status} /></div>
          <h3 className="mt-1.5 truncate text-lg font-bold">{d.title}</h3>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-muted"><span>{t('donation.servings', { count: d.servings })}</span><FoodMark type={d.foodType} /></p>
          <p className="mt-1 truncate text-sm text-muted">{[who, formatWhen(d.createdAt, i18n.resolvedLanguage)].filter(Boolean).join(', ')}</p>
        </div>
        {!done && <FreshnessRing createdAt={d.createdAt} expiresAt={d.expiresAt} size={64} className="self-center" />}
      </Link>
    </motion.li>
  );
}
