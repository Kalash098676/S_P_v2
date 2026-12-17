import { useEffect, useRef, useState } from 'react';
import { motion, useMotionValue, animate, useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';

const KEYS = ['a', 'b', 'c', 'd'];

export function StoriesCarousel() {
  const { t, i18n } = useTranslation();
  const reduce = useReducedMotion();
  const wrap = useRef(null);
  const track = useRef(null);
  const x = useMotionValue(0);
  const [min, setMin] = useState(0);
  useEffect(() => {
    const measure = () => {
      const limit = Math.min(0, wrap.current.offsetWidth - track.current.scrollWidth);
      setMin(limit);
      x.set(Math.max(limit, x.get()));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(wrap.current);
    return () => ro.disconnect();
  }, [x, i18n.resolvedLanguage]);
  const move = (dir) => {
    const target = Math.max(min, Math.min(0, x.get() - dir * 380));
    animate(x, target, reduce ? { duration: 0 } : { type: 'spring', stiffness: 200, damping: 28 });
  };
  return (
    <section className="py-24" aria-labelledby="stories">
      <div className="container-page flex items-end justify-between gap-4">
        <div>
          <h2 id="stories" className="text-3xl font-extrabold sm:text-5xl">{t('landing.stories.title')}</h2>
          <p className="mt-3 text-muted">{t('landing.stories.note')}</p>
        </div>
        <div className="hidden gap-2 sm:flex">
          <Button variant="outline" size="icon" onClick={() => move(-1)} aria-label={t('common.previous')}><ChevronLeft /></Button>
          <Button variant="outline" size="icon" onClick={() => move(1)} aria-label={t('common.next')}><ChevronRight /></Button>
        </div>
      </div>
      <div className="container-page mt-10 overflow-x-clip">
        <div ref={wrap}>
          <motion.ul ref={track} drag="x" dragConstraints={{ left: min, right: 0 }} style={{ x }} className="flex w-max cursor-grab touch-pan-y gap-5 active:cursor-grabbing">
            {KEYS.map((k) => (
              <li key={k} className="flex w-[min(22rem,82vw)] flex-col justify-between rounded-card border border-line bg-surface p-7 shadow-card select-none">
                <p className="font-display text-xl leading-snug font-semibold">{t(`landing.stories.${k}`)}</p>
                <p className="mt-8 text-sm text-muted">{t(`landing.stories.${k}By`)}</p>
              </li>
            ))}
          </motion.ul>
        </div>
      </div>
    </section>
  );
}
