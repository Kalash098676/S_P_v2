import { useEffect, useRef } from 'react';
import { useInView } from 'framer-motion';
import { Check, Clock, KeyRound, MapPin, Soup } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { prefersReducedMotion } from '@/lib/device.js';
import { cn } from '@/lib/utils.js';
import { Badge } from '@/components/ui/card.jsx';

const Mini = ({ children }) => {
  const { t } = useTranslation();
  return (
    <div className="glass relative w-full max-w-xs rounded-card p-5 shadow-float">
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
        <div className="mb-3 grid h-24 place-items-center rounded-control bg-accent-soft text-accent-ink"><Soup className="size-10" /></div>
        <p className="font-semibold">{d('dal')}</p>
        <div className="mt-2 flex flex-wrap gap-2"><Badge tone="green">{d('veg')}</Badge><Badge tone="amber"><Clock />{d('safe')}</Badge></div>
      </Mini>
    );
  }
  if (step === 2) {
    return (
      <Mini>
        {[92, 74, 61].map((s, i) => (
          <div key={s} className={cn('flex items-center gap-3 rounded-control p-2.5', i === 0 && 'bg-soft')}>
            <MapPin className={cn('size-5', i === 0 ? 'text-primary' : 'text-muted')} />
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-raised"><div className={cn('h-full rounded-full', i === 0 ? 'bg-primary' : 'bg-muted/50')} style={{ width: `${s}%` }} /></div>
            <span className="tabular text-sm font-semibold">{s}</span>
          </div>
        ))}
        <p className="mt-2 text-sm text-muted">{d('near')}, {d('km')}</p>
      </Mini>
    );
  }
  if (step === 3) {
    return (
      <Mini>
        <p className="flex items-center gap-2 text-sm text-muted"><KeyRound className="size-4" />{d('code')}</p>
        <p className="tabular mt-2 font-display text-4xl font-extrabold tracking-[.18em]">482913</p>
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

export function StoryScroll() {
  const root = useRef(null);
  const { t } = useTranslation();
  const near = useInView(root, { once: true, margin: '500px' });
  useEffect(() => {
    if (!near || prefersReducedMotion()) return undefined;
    let ctx;
    let dead = false;
    Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(([{ gsap }, { ScrollTrigger }]) => {
      if (dead) return;
      gsap.registerPlugin(ScrollTrigger);
      ctx = gsap.context(() => {
        gsap.fromTo('[data-path]', { clipPath: 'inset(0 0 100% 0)' }, {
          clipPath: 'inset(0 0 0% 0)', ease: 'none',
          scrollTrigger: { trigger: root.current, start: 'top 65%', end: 'bottom 75%', scrub: 0.6 },
        });
        gsap.utils.toArray('[data-step]').forEach((el) => {
          gsap.from(el.querySelectorAll('[data-in]'), {
            opacity: 0, y: 46, stagger: 0.12, duration: 0.8, ease: 'power3.out',
            scrollTrigger: { trigger: el, start: 'top 76%' },
          });
        });
      }, root);
    });
    return () => { dead = true; ctx?.revert(); };
  }, [near]);

  const path = 'M50 0 C50 6 24 8 24 14 S76 30 76 38 S24 54 24 62 S76 78 76 86 S50 96 50 100';
  return (
    <section className="container-page py-24" aria-labelledby="story">
      <h2 id="story" className="mx-auto max-w-2xl text-center text-3xl font-extrabold sm:text-5xl">{t('landing.story.title')}</h2>
      <ol ref={root} className="relative mt-16 grid gap-16 md:gap-24">
        <li aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-1/2 hidden w-[16%] -translate-x-1/2 md:block">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full text-line"><path d={path} fill="none" stroke="currentColor" strokeWidth="3" vectorEffect="non-scaling-stroke" strokeDasharray="2 10" strokeLinecap="round" /></svg>
          <svg data-path viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full text-primary"><path d={path} fill="none" stroke="currentColor" strokeWidth="4" vectorEffect="non-scaling-stroke" strokeLinecap="round" /></svg>
        </li>
        {[1, 2, 3, 4].map((n) => (
          <li key={n} data-step className={cn('relative flex flex-col gap-6 md:items-center md:justify-between md:gap-16', n % 2 ? 'md:flex-row' : 'md:flex-row-reverse')}>
            <div data-in className="max-w-md md:w-5/12">
              <h3 className="flex items-baseline gap-3 text-2xl font-bold sm:text-3xl"><span className="tabular text-accent-ink">{n}</span>{t(`landing.story.s${n}t`)}</h3>
              <p className="mt-3 text-lg text-muted">{t(`landing.story.s${n}`)}</p>
            </div>
            <div data-in className="flex md:w-5/12 md:justify-center"><Visual step={n} /></div>
          </li>
        ))}
      </ol>
    </section>
  );
}
