import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/card.jsx';
import { Button } from '@/components/ui/button.jsx';
import { prefersReducedMotion } from '@/lib/device.js';
import { cn } from '@/lib/utils.js';

const KEYS = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];

export function StoriesCarousel() {
  const { t } = useTranslation();
  const track = useRef(null);
  const [at, setAt] = useState({ index: 0, start: true, end: false });

  useEffect(() => {
    const el = track.current;
    const read = () => {
      const max = el.scrollWidth - el.clientWidth;
      const end = el.scrollLeft >= max - 4;
      const step = el.children[1].offsetLeft - el.children[0].offsetLeft;
      const next = { index: end ? KEYS.length - 1 : Math.round(el.scrollLeft / step), start: el.scrollLeft < 4, end };
      setAt((old) => (old.index === next.index && old.start === next.start && old.end === next.end ? old : next));
    };
    read();
    el.addEventListener('scroll', read, { passive: true });
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => { el.removeEventListener('scroll', read); ro.disconnect(); };
  }, []);

  const scrollTo = (i) => {
    const el = track.current;
    const card = el.children[Math.max(0, Math.min(KEYS.length - 1, i))];
    el.scrollTo({ left: card.offsetLeft - el.children[0].offsetLeft, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  };
  const fade = at.end ? undefined : 'linear-gradient(to right, #000 calc(100% - 5rem), transparent)';

  return (
    <section className="container-page py-16" aria-labelledby="stories">
      <div className="flex items-end justify-between gap-4">
        <div>
          <Badge tone="amber">{t('landing.stories.badge')}</Badge>
          <h2 id="stories" className="mt-3 text-2xl font-bold sm:text-4xl">{t('landing.stories.title')}</h2>
          <p className="mt-2 text-muted">{t('landing.stories.note')}</p>
        </div>
        <div className="hidden gap-2 sm:flex">
          <Button variant="outline" size="icon" disabled={at.start} onClick={() => scrollTo(at.index - 1)} aria-label={t('common.previous')}><ChevronLeft /></Button>
          <Button variant="outline" size="icon" disabled={at.end} onClick={() => scrollTo(at.index + 1)} aria-label={t('common.next')}><ChevronRight /></Button>
        </div>
      </div>
      {/* Focusable, so the arrow keys scroll it. */}
      <ul ref={track} tabIndex={0} aria-labelledby="stories" style={{ maskImage: fade }} className="no-scrollbar relative mt-8 flex snap-x snap-mandatory gap-5 overflow-x-auto py-2">
        {KEYS.map((k) => (
          <li key={k} className="flex w-[min(21rem,80vw)] shrink-0 snap-start flex-col justify-between rounded-card border border-line bg-surface p-6 shadow-card">
            <p className="font-display text-lg leading-snug font-semibold">{t(`landing.stories.${k}`)}</p>
            <p className="mt-6 text-sm text-muted">{t(`landing.stories.${k}By`)}</p>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex justify-center">
        {KEYS.map((k, i) => (
          <button key={k} type="button" onClick={() => scrollTo(i)} aria-label={t('landing.stories.go', { n: i + 1 })} aria-current={i === at.index || undefined} className="grid size-7 place-items-center">
            <span className={cn('h-2 rounded-full transition-[width,background-color]', i === at.index ? 'w-5 bg-primary' : 'w-2 bg-muted/50')} />
          </button>
        ))}
      </div>
    </section>
  );
}
