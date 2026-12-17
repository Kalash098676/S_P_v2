import { useEffect, useRef } from 'react';
import { motion, useInView, useReducedMotion } from 'framer-motion';
import { Crown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ease, NumberTicker } from '@/components/motion/index.jsx';
import { celebrate } from '@/components/motion/SuccessCheck.jsx';
import { cn } from '@/lib/utils.js';
import { Avatar, Earned, RankChange } from './boardBits.jsx';

// Gold, silver and bronze. The order on screen is 2, 1, 3; in the page it is 1, 2, 3.
const PLACE = {
  1: { order: 'order-2', bar: 'h-46 sm:h-58 bg-accent text-[#14211a]', ring: 'bg-accent text-[#14211a] ring-accent', size: 'size-16 text-xl sm:size-22 sm:text-3xl' },
  2: { order: 'order-1', bar: 'h-37 sm:h-46 bg-raised text-ink border border-b-0 border-line', ring: 'bg-raised text-ink ring-line', size: 'size-13 text-base sm:size-18 sm:text-2xl' },
  3: { order: 'order-3', bar: 'h-30 sm:h-37 bg-accent-soft text-accent-ink', ring: 'bg-accent-soft text-accent-ink ring-accent-soft', size: 'size-13 text-base sm:size-18 sm:text-2xl' },
};
const KEY = 'sp-confetti';

export function Podium({ rows }) {
  const { t } = useTranslation();
  const reduce = useReducedMotion();
  const first = useRef(null);
  const seen = useInView(first, { once: true, amount: 0.6 });
  useEffect(() => {
    if (!seen || reduce) return undefined;
    try { if (sessionStorage.getItem(KEY)) return undefined; } catch { return undefined; }
    const id = setTimeout(() => {
      const r = first.current?.getBoundingClientRect();
      if (!r) return;
      sessionStorage.setItem(KEY, '1');
      celebrate({ x: (r.left + r.width / 2) / window.innerWidth, y: Math.max(0.1, r.top / window.innerHeight) }).catch(() => {});
    }, 900); // once the bar has risen
    return () => clearTimeout(id);
  }, [seen, reduce]);
  return (
    <ol className="grid grid-cols-3 items-end gap-2 sm:gap-4">
      {rows.map((r) => {
        const p = PLACE[r.rank];
        const delay = (3 - r.rank) * 0.15;
        return (
          <li key={r.rank} ref={r.rank === 1 ? first : undefined} className={cn('min-w-0 text-center', p.order)}>
            <motion.div initial={{ opacity: 0, y: reduce ? 0 : 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: delay + 0.35, ease }} className="grid justify-items-center px-1 pb-3">
              {r.rank === 1 && (
                <motion.span aria-hidden="true" initial={reduce ? false : { opacity: 0, y: -18, rotate: -14 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 14, delay: 0.85 }}>
                  <Crown className="size-8 fill-accent text-accent-ink sm:size-10" strokeWidth={1.5} />
                </motion.span>
              )}
              <Avatar name={r.name} className={cn('ring-3 ring-offset-3 ring-offset-bg', p.ring, p.size)} />
              <p className="mt-3 line-clamp-2 text-sm leading-tight font-bold break-words sm:text-lg">{r.name}</p>
              {r.city && <p className="max-w-full truncate text-xs text-muted sm:text-sm">{r.city}</p>}
              <Earned ids={r.badges} max={3} className="mt-1.5 justify-center" />
            </motion.div>
            <div className="overflow-hidden rounded-t-card">
              <motion.div initial={reduce ? false : { y: '101%' }} animate={{ y: 0 }} transition={{ duration: 0.7, delay, ease }} className={cn('grid content-start justify-items-center rounded-t-card px-1 pt-3 sm:pt-4', p.bar)}>
                <span className="font-display text-3xl leading-none font-extrabold sm:text-5xl"><span className="sr-only">{t('map.board.place', { n: '' })}</span>{r.rank}</span>
                <span className="mt-1.5 font-display text-lg leading-tight font-bold sm:text-2xl"><NumberTicker value={r.meals} /></span>
                <span className="text-xs sm:text-sm">{t('chart.meals')}</span>
                <RankChange row={r} plain className="mt-1" />
              </motion.div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
