import { Link } from 'react-router';
import { ArrowRight, Bike, HeartHandshake, Mic, UtensilsCrossed } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { Badge } from '@/components/ui/card.jsx';
import { Reveal, TiltCard } from '@/components/motion/index.jsx';
import { MapPreview } from './MapPreview.jsx';
import { StoriesCarousel } from './StoriesCarousel.jsx';
import { StoryScroll } from './StoryScroll.jsx';

function Voice() {
  const { t } = useTranslation();
  const v = (k) => t(`landing.voice.${k}`);
  const rows = [['food', v('foodV')], ['servings', '30'], ['type', t('landing.story.demo.veg')], ['until', v('untilV')]];
  return (
    <section className="container-page py-12">
      <div className="grid gap-10 rounded-[2rem] bg-[#0e3a25] p-7 text-[#ecf3ee] sm:p-12 lg:grid-cols-2 lg:items-center">
        <Reveal>
          <h2 className="text-3xl font-extrabold sm:text-5xl">{v('title')}</h2>
          <p className="mt-4 max-w-lg text-lg text-[#b9d3c4]">{v('text')}</p>
        </Reveal>
        <Reveal delay={0.1} className="grid gap-4">
          <p className="flex items-start gap-4 rounded-card bg-white/10 p-5 font-display text-lg font-semibold">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-[#14211a]"><Mic className="size-5" /></span>
            <span className="pt-1.5">{v('quote')}</span>
          </p>
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-card bg-white/15">
            {rows.map(([k, val]) => (
              <div key={k} className="bg-[#134a30] p-4"><dt className="text-sm text-[#b9d3c4]">{v(k)}</dt><dd className="font-semibold">{val}</dd></div>
            ))}
          </dl>
        </Reveal>
      </div>
    </section>
  );
}

const ROLES = [['donor', UtensilsCrossed, 'donate'], ['ngo', HeartHandshake, 'ngo'], ['volunteer', Bike, 'volunteer']];
function Roles() {
  const { t } = useTranslation();
  return (
    <section className="relative py-24" aria-labelledby="roles">
      <div className="aurora aurora-soft"><i /><i /><i /></div>
      <div className="container-page">
        <h2 id="roles" className="text-3xl font-extrabold sm:text-5xl">{t('landing.roles.title')}</h2>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {ROLES.map(([role, Icon, cta], i) => (
            <Reveal key={role} delay={i * 0.08}>
              <TiltCard>
                <div className="glass flex h-full flex-col rounded-card p-7 shadow-float">
                  <Icon className="size-9 text-primary" strokeWidth={1.75} />
                  <h3 className="mt-10 text-2xl font-bold">{t(`landing.roles.${role}T`)}</h3>
                  <p className="mt-2 mb-7 text-muted">{t(`landing.roles.${role}`)}</p>
                  <Button asChild variant="secondary" className="mt-auto self-start"><Link to={`/register?role=${role}`}>{t(`landing.hero.${cta}`)}<ArrowRight /></Link></Button>
                </div>
              </TiltCard>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

const PARTNERS = ['Annapurna Kitchens', 'Roti Circle', 'Second Serving', 'Seva Rasoi', 'Green Thali', 'Mithila Caterers', 'City Hostels Co-op'];
function Voices() {
  const { t } = useTranslation();
  const row = (hidden) => (
    <ul aria-hidden={hidden || undefined} className="flex shrink-0 flex-wrap items-center md:flex-nowrap">
      {PARTNERS.map((p) => <li key={p} className="px-8 py-2 font-display text-xl font-bold whitespace-nowrap text-muted">{p}</li>)}
    </ul>
  );
  return (
    <section className="pb-24" aria-labelledby="voices">
      <div className="container-page">
        <div className="flex flex-wrap items-center gap-3"><h2 id="voices" className="text-2xl font-bold sm:text-3xl">{t('landing.voices.title')}</h2><Badge>{t('common.sample')}</Badge></div>
        <div className="mt-8 grid gap-8 md:grid-cols-3">
          {['a', 'b', 'c'].map((k, i) => (
            <Reveal key={k} delay={i * 0.08} as="figure" className="border-t-2 border-accent pt-5">
              <blockquote className="font-display text-xl leading-snug font-semibold">{t(`landing.voices.${k}`)}</blockquote>
              <figcaption className="mt-3 text-sm text-muted">{t(`landing.voices.${k}By`)}</figcaption>
            </Reveal>
          ))}
        </div>
        <div className="mt-20 flex items-center gap-3"><h2 className="text-lg font-bold">{t('landing.partners')}</h2><Badge>{t('common.sample')}</Badge></div>
      </div>
      <div className="marquee-wrap mt-4 overflow-hidden"><div className="marquee">{row(false)}{row(true)}</div></div>
    </section>
  );
}

/** Everything under the first screen, kept out of the first paint. */
export default function Below({ points }) {
  const { t } = useTranslation();
  return (
    <>
      <StoryScroll />
      <Voice />
      <Roles />
      <MapPreview points={points} />
      <StoriesCarousel />
      <Voices />
      <section className="container-page">
        <div className="relative isolate overflow-hidden rounded-[2rem] border border-line px-7 py-16 text-center sm:py-20">
          <div className="aurora grain"><i /><i /><i /></div>
          <h2 className="text-3xl font-extrabold sm:text-5xl">{t('landing.cta.title')}</h2>
          <p className="mt-4 text-lg text-muted">{t('landing.cta.text')}</p>
          <Button asChild variant="accent" size="lg" className="mt-8"><Link to="/register?role=donor">{t('landing.hero.donate')}<ArrowRight /></Link></Button>
        </div>
      </section>
    </>
  );
}
