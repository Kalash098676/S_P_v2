import { Link } from 'react-router';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Bike, HeartHandshake, Mic, UtensilsCrossed } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { Reveal, TiltCard } from '@/components/motion/index.jsx';
import { cn } from '@/lib/utils.js';
import { ImpactMonth } from '@/features/report/ImpactMonth.jsx';
import { MapPreview } from './MapPreview.jsx';
import { StoriesCarousel } from './StoriesCarousel.jsx';
import { StoryScroll } from './StoryScroll.jsx';

const BARS = [0.45, 0.8, 0.55, 1, 0.7, 0.9, 0.5, 0.75, 0.4];
const fields = { hidden: {}, show: { transition: { delayChildren: 0.5, staggerChildren: 0.45 } } };

function Voice() {
  const { t } = useTranslation();
  const reduce = useReducedMotion();
  const v = (k) => t(`landing.voice.${k}`);
  const rows = [['food', v('foodV')], ['servings', '30'], ['type', t('landing.story.demo.veg')], ['until', v('untilV')]];
  const field = { hidden: { opacity: 0.001, y: reduce ? 0 : 8 }, show: { opacity: 1, y: 0, transition: { duration: 0.35 } } };
  return (
    <section className="bg-band py-14 text-band-ink sm:py-16" aria-labelledby="voice">
      <div className="container-page grid gap-8 lg:grid-cols-2 lg:items-center lg:gap-12">
        <Reveal>
          <h2 id="voice" className="text-2xl font-bold sm:text-4xl">{v('title')}</h2>
          <p className="mt-3 max-w-lg text-lg text-band-muted">{v('text')}</p>
        </Reveal>
        <Reveal delay={0.08} className="grid gap-4">
          <div className="rounded-card bg-band-raised p-5">
            <div className="flex items-center gap-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-[#14211a]"><Mic className="size-5" /></span>
              <span aria-hidden="true" className="flex h-9 items-center gap-1">{BARS.map((h, i) => <i key={i} className="wave-bar" style={{ height: `${h * 100}%`, animationDelay: `${i * -0.17}s` }} />)}</span>
            </div>
            <p className="mt-4 font-display text-lg font-semibold">{v('quote')}</p>
          </div>
          <motion.dl variants={fields} initial="hidden" whileInView="show" viewport={{ once: true, margin: '0px 0px -10% 0px' }} className="grid grid-cols-2 gap-2">
            {rows.map(([k, val]) => (
              <motion.div variants={field} key={k} className="rounded-control bg-band-raised px-4 py-3"><dt className="text-sm text-band-muted">{v(k)}</dt><dd className="font-semibold">{val}</dd></motion.div>
            ))}
          </motion.dl>
        </Reveal>
      </div>
    </section>
  );
}

const ROLES = [
  ['donor', UtensilsCrossed, 'donate', 'bg-accent', 'bg-accent-soft text-accent-ink'],
  ['ngo', HeartHandshake, 'ngo', 'bg-primary', 'bg-soft text-primary'],
  ['volunteer', Bike, 'volunteer', 'bg-need', 'bg-need/12 text-need-ink'],
];
function Roles() {
  const { t } = useTranslation();
  return (
    <section className="relative py-16 sm:py-20" aria-labelledby="roles">
      <div className="aurora aurora-soft"><i /><i /><i /></div>
      <div className="container-page">
        <h2 id="roles" className="text-2xl font-bold sm:text-4xl">{t('landing.roles.title')}</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {ROLES.map(([role, Icon, cta, edge, tint], i) => (
            <Reveal key={role} delay={i * 0.06}>
              <TiltCard>
                {/* The link in the button is stretched over the whole card. */}
                <div className="glass relative flex h-full flex-col overflow-hidden rounded-card p-6 shadow-float focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-accent">
                  <span aria-hidden="true" className={cn('absolute inset-x-0 top-0 h-1', edge)} />
                  <span className={cn('grid size-13 place-items-center rounded-control', tint)}><Icon className="size-7" strokeWidth={1.75} /></span>
                  <h3 className="mt-5 text-xl font-bold sm:text-2xl">{t(`landing.roles.${role}T`)}</h3>
                  <p className="mt-2 mb-6 text-muted">{t(`landing.roles.${role}`)}</p>
                  <Link to={`/register?role=${role}`} className={cn('mt-auto inline-flex h-11 items-center gap-2 self-start rounded-control px-5 font-semibold outline-none after:absolute after:inset-0 after:rounded-card', tint)}>{t(`landing.hero.${cta}`)}<ArrowRight className="size-[1.15em] transition-transform group-hover:translate-x-1" /></Link>
                </div>
              </TiltCard>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Everything under the first screen, kept out of the first paint. */
export default function Below({ points }) {
  const { t } = useTranslation();
  return (
    <>
      <ImpactMonth />
      <StoryScroll />
      <Voice />
      <Roles />
      <MapPreview points={points} />
      <StoriesCarousel />
      <section className="container-page">
        <div className="relative isolate overflow-hidden rounded-[2rem] border border-line px-7 py-14 text-center sm:py-16">
          <div className="aurora grain"><i /><i /><i /></div>
          <h2 className="text-2xl font-bold sm:text-4xl">{t('landing.cta.title')}</h2>
          <p className="mt-3 text-lg text-muted">{t('landing.cta.text')}</p>
          <Button asChild variant="accent" size="lg" className="mt-7"><Link to="/register?role=donor">{t('landing.hero.donate')}<ArrowRight /></Link></Button>
        </div>
      </section>
    </>
  );
}
