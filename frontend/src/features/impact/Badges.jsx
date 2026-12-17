import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Lock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { celebrate } from '@/components/motion/SuccessCheck.jsx';
import { stagger, staggerItem } from '@/components/motion/index.jsx';
import { useAuth } from '@/features/auth/AuthContext.jsx';
import { formatDate } from '@/lib/format.js';
import { cn, formatNumber } from '@/lib/utils.js';

const TIER = { first_rescue: 1, rescues_5: 2, rescues_25: 3, meals_100: 1, meals_500: 2, meals_2500: 3, co2_100: 2 };
const FACE = { 1: ['#E3F1E7', '#12703F'], 2: ['#FBE0A8', '#8A4B00'], 3: ['#F5A623', '#14211A'] };
const SYMBOL = {
  rescues: 'M34 52h28a14 14 0 0 1-28 0zM48 26v10M38 30v7M58 30v7',
  meals: 'M34 48a14 14 0 1 0 28 0a14 14 0 1 0-28 0M26 34v30M70 34v30',
  co2eKg: 'M36 60c0-20 10-28 26-28c0 18-8 28-26 28zM36 64c3-10 8-16 15-21',
};

function Medal({ badge }) {
  const [bg, ink] = FACE[TIER[badge.id]];
  return (
    <svg viewBox="0 0 96 96" className={cn('size-20', !badge.earnedAt && 'opacity-35 grayscale')} aria-hidden="true">
      {/* Scalloped like a pressed foil plate */}
      <path fill={bg} stroke={ink} strokeWidth="2" d={Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * Math.PI * 2; const r = i % 2 ? 41 : 45; return `${i ? 'L' : 'M'}${(48 + r * Math.cos(a)).toFixed(1)} ${(48 + r * Math.sin(a)).toFixed(1)}`; }).join('') + 'Z'} />
      <circle cx="48" cy="48" r="33" fill="none" stroke={ink} strokeWidth="1.5" opacity=".45" />
      <path d={SYMBOL[badge.field]} fill="none" stroke={ink} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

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
            <motion.div style={{ transformPerspective: 600 }} initial={isNew && !reduce ? { rotateY: 540, scale: 0.4 } : false} animate={{ rotateY: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 70, damping: 13, delay: 0.35 }}><Medal badge={b} /></motion.div>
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
