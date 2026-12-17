import { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { Check, Clock, KeyRound, MapPin, Soup } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils.js';
import { Badge } from '@/components/ui/card.jsx';
import { Reveal } from '@/components/motion/index.jsx';

const Mini = ({ children }) => {
  const { t } = useTranslation();
  return (
    <div className="glass relative w-full max-w-xs rounded-card p-4 shadow-float">
      <span className="absolute -top-2.5 right-4 rounded-full bg-raised px-2 text-[.7rem] font-medium text-muted">{t('landing.story.demo.example')}</span>
      {children}
    </div>
  );
};

function Visual({ step }) {
  const { t } = useTranslation();
  const d = (k) => t(`landing.story.demo.${k}`);
  if (step === 1) {
    return (
      <Mini>
        <div className="flex items-center gap-4">
          <div className="grid size-20 shrink-0 place-items-center rounded-control bg-accent-soft text-accent-ink"><Soup className="size-9" /></div>
          <div><p className="font-semibold">{d('dal')}</p><div className="mt-2 flex flex-wrap gap-1.5"><Badge tone="green">{d('veg')}</Badge><Badge tone="amber"><Clock />{d('safe')}</Badge></div></div>
        </div>
      </Mini>
    );
  }
  if (step === 2) {
    return (
      <Mini>
        {[92, 74, 61].map((s, i) => (
          <div key={s} className={cn('flex items-center gap-3 rounded-control px-2.5 py-1.5', i === 0 && 'bg-soft')}>
            <MapPin className={cn('size-5', i === 0 ? 'text-primary' : 'text-muted')} />
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-raised"><div className={cn('h-full rounded-full', i === 0 ? 'bg-primary' : 'bg-muted/50')} style={{ width: `${s}%` }} /></div>
            <span className="tabular text-sm font-semibold">{s}</span>
          </div>
        ))}
        <p className="mt-1.5 text-sm text-muted">{d('near')}, {d('km')}</p>
      </Mini>
    );
  }
  if (step === 3) {
    return (
      <Mini>
        <p className="flex items-center gap-2 text-sm text-muted"><KeyRound className="size-4" />{d('code')}</p>
        <p className="tabular mt-1 font-display text-4xl font-bold tracking-[.18em]">482913</p>
      </Mini>
    );
  }
  return (
    <Mini>
      <div className="flex items-center gap-4">
        <span className="grid size-14 place-items-center rounded-full bg-primary text-on-primary"><Check className="size-7" strokeWidth={3} /></span>
        <p className="font-display text-xl font-bold">{d('done')}</p>
      </div>
    </Mini>
  );
}

const PATH = 'M50 0 C50 6 24 8 24 14 S76 30 76 38 S24 54 24 62 S76 78 76 86 S50 96 50 100';
const line = { d: PATH, fill: 'none', stroke: 'currentColor', vectorEffect: 'non-scaling-stroke', strokeLinecap: 'round' };

/** A dashed route that fills in while scrolling. The drawing uses a mask,
    because pathLength is wrong on strokes that do not scale with the picture. */
function Route({ target }) {
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target, offset: ['start 65%', 'end 75%'] });
  const pathLength = useTransform(scrollYProgress, (v) => (reduce ? 1 : v));
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
      <mask id="route-drawn" maskUnits="userSpaceOnUse" x="-10" y="-5" width="120" height="110"><motion.path d={PATH} fill="none" stroke="#fff" strokeWidth="14" style={{ pathLength }} /></mask>
      <path {...line} strokeWidth="3" strokeDasharray="2 10" className="text-line" />
      <g mask="url(#route-drawn)"><path {...line} strokeWidth="4" className="text-primary" /></g>
    </svg>
  );
}

export function StoryScroll() {
  const root = useRef(null);
  const { t } = useTranslation();
  return (
    <section className="border-t border-line bg-surface" aria-labelledby="story"><div className="container-page py-14 sm:py-20">
      <h2 id="story" className="mx-auto max-w-2xl text-center text-2xl font-bold sm:text-4xl">{t('landing.story.title')}</h2>
      <ol ref={root} className="relative mt-9 grid gap-9 md:gap-12">
        <li aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-1/2 hidden w-[16%] -translate-x-1/2 md:block"><Route target={root} /></li>
        {[1, 2, 3, 4].map((n) => (
          <li key={n} className={cn('relative flex flex-col gap-5 md:items-center md:justify-between md:gap-16', n % 2 ? 'md:flex-row' : 'md:flex-row-reverse')}>
            <Reveal className="max-w-md md:w-5/12">
              <h3 className="flex items-center gap-3 text-xl font-bold sm:text-2xl"><span className="tabular grid size-9 shrink-0 place-items-center rounded-full bg-primary text-base text-on-primary">{n}</span>{t(`landing.story.s${n}t`)}</h3>
              <p className="mt-2 text-muted sm:text-lg">{t(`landing.story.s${n}`)}</p>
            </Reveal>
            <Reveal delay={0.08} className="flex md:w-5/12 md:justify-center"><Visual step={n} /></Reveal>
          </li>
        ))}
      </ol>
    </div></section>
  );
}
