import { useRef } from 'react';
import { Link } from 'react-router';
import { motion, useReducedMotion, useScroll, useSpring } from 'framer-motion';
import { ArrowRight, Bike, Building2, Camera, KeyRound, Leaf } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { PageTitle } from '@/components/layout/PageTitle.jsx';
import { Reveal } from '@/components/motion/index.jsx';

const STEPS = [Camera, Building2, Bike, KeyRound, Leaf];

export default function HowItWorks() {
  const { t } = useTranslation();
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 70%', 'end 60%'] });
  const line = useSpring(scrollYProgress, { stiffness: 120, damping: 28 });
  return (
    <div className="container-page max-w-4xl pt-10">
      <PageTitle title={t('info.how.title')}>{t('info.how.text')}</PageTitle>
      <div ref={ref} className="relative mt-10">
        <span aria-hidden="true" className="absolute top-2 bottom-10 left-7 w-1 -translate-x-1/2 rounded-full bg-raised" />
        <motion.span aria-hidden="true" style={{ scaleY: reduce ? 1 : line }} className="absolute top-2 bottom-10 left-7 w-1 origin-top -translate-x-1/2 rounded-full bg-primary" />
        <ol className="grid gap-10">
          {STEPS.map((Icon, i) => (
            <Reveal as="li" key={i} className="relative grid grid-cols-[3.5rem_1fr] gap-5">
              <span className="grid size-14 place-items-center rounded-full border-4 border-bg bg-primary text-on-primary"><Icon className="size-6" /></span>
              <div className="pt-2"><h2 className="text-xl font-bold sm:text-2xl">{t(`info.how.s${i + 1}`)}</h2><p className="mt-2 max-w-xl text-muted">{t(`info.how.s${i + 1}t`)}</p></div>
            </Reveal>
          ))}
        </ol>
      </div>
      <section className="mt-16 rounded-card bg-soft p-6 sm:p-9"><h2 className="text-2xl font-bold">{t('info.how.plan')}</h2>
        <dl className="mt-6 grid gap-x-10 gap-y-6 sm:grid-cols-2">{[1, 2, 3, 4].map((n) => <div key={n}><dt className="font-bold">{t(`info.how.p${n}`)}</dt><dd className="mt-1 text-muted">{t(`info.how.p${n}t`)}</dd></div>)}</dl>
      </section>
      <Button asChild variant="accent" size="lg" className="mt-10"><Link to="/register">{t('info.how.start')}<ArrowRight /></Link></Button>
    </div>
  );
}
