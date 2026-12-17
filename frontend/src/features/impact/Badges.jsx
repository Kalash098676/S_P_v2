import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Lock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { celebrate } from '@/components/motion/SuccessCheck.jsx';
import { stagger, staggerItem } from '@/components/motion/index.jsx';
import { useAuth } from '@/features/auth/AuthContext.jsx';
import { formatDate } from '@/lib/format.js';
import { cn, formatNumber } from '@/lib/utils.js';
import { Medal } from './Medal.jsx';

/** Badges seen for the first time on this device flip in with confetti. */
export function Badges({ badges }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage;
  const { user } = useAuth();
  const reduce = useReducedMotion();
  const [fresh] = useState(() => {
    const key = `sp-badges-${user.id}`;
    try {
      const seen = JSON.parse(localStorage.getItem(key) ?? '[]');
      const earned = badges.filter((b) => b.earnedAt).map((b) => b.id);
      localStorage.setItem(key, JSON.stringify(earned));
      return earned.filter((b) => !seen.includes(b));
    } catch { return []; }
  });
  useEffect(() => { if (fresh.length) celebrate(); }, [fresh]);
  return (
    <motion.ul variants={stagger} initial="hidden" animate="show" className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
      {badges.map((b) => {
        const isNew = fresh.includes(b.id);
        return (
          <motion.li key={b.id} variants={staggerItem} className={cn('relative grid content-start justify-items-center gap-1.5 rounded-card border p-4 text-center', b.earnedAt ? 'border-line bg-surface shadow-card' : 'border-dashed border-line')}>
            {isNew && <span className="absolute -top-2.5 rounded-full bg-accent px-2.5 py-0.5 text-xs font-bold text-[#14211a]">{t('impact.newBadge')}</span>}
            <motion.div style={{ transformPerspective: 600 }} initial={isNew && !reduce ? { rotateY: 540, scale: 0.4 } : false} animate={{ rotateY: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 70, damping: 13, delay: 0.35 }}><Medal id={b.id} className={cn(!b.earnedAt && 'opacity-35 grayscale')} /></motion.div>
            <p className="text-sm leading-snug font-bold">{t(`impact.badge.${b.id}`)}</p>
            {b.earnedAt ? <p className="text-xs text-muted">{t('impact.earned', { when: formatDate(b.earnedAt, lang) })}</p> : (
              <div className="grid w-full gap-1.5 text-xs text-muted">
                <span className="flex items-center justify-center gap-1"><Lock className="size-3" />{t('impact.progress', { a: formatNumber(b.progress, lang), b: formatNumber(b.goal, lang) })} {t(`impact.unit.${b.field}`)}</span>
                <span aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-raised"><span className="block h-full rounded-full bg-primary" style={{ width: `${(b.progress / b.goal) * 100}%` }} /></span>
              </div>
            )}
          </motion.li>
        );
      })}
    </motion.ul>
  );
}
