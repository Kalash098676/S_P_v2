import { Check, TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Card } from '@/components/ui/card.jsx';
import { PageTitle } from '@/components/layout/PageTitle.jsx';

const GROUPS = [['cook', 'c'], ['carry', 'v'], ['serve', 'n']];

export default function FoodSafety() {
  const { t } = useTranslation();
  return (
    <div className="container-page grid max-w-5xl gap-8 pt-10">
      <PageTitle title={t('info.safety.title')}>{t('info.safety.text')}</PageTitle>
      <div className="flex items-center gap-5 rounded-card bg-accent p-6 text-[#14211a] sm:p-8"><TriangleAlert className="size-10 shrink-0" /><div><h2 className="text-2xl font-extrabold sm:text-3xl">{t('info.safety.rule')}</h2><p className="mt-1">{t('info.safety.ruleT')}</p></div></div>
      <section aria-labelledby="times"><h2 id="times" className="mb-4 text-2xl font-bold">{t('info.safety.times')}</h2>
        <div className="overflow-x-auto rounded-card border border-line bg-surface" tabIndex={0} role="region" aria-labelledby="times">
          <table className="w-full min-w-[34rem] text-left"><thead className="bg-raised text-sm"><tr>{['food', 'room', 'cold'].map((k) => <th key={k} scope="col" className="px-5 py-3 font-semibold">{t(`info.safety.${k}`)}</th>)}</tr></thead>
            <tbody className="divide-y divide-line">{[1, 2, 3, 4, 5].map((n) => <tr key={n}><th scope="row" className="px-5 py-3.5 font-semibold">{t(`info.safety.f${n}`)}</th><td className="px-5 py-3.5">{t(`info.safety.f${n}r`)}</td><td className="px-5 py-3.5">{t(`info.safety.f${n}c`)}</td></tr>)}</tbody></table>
        </div>
      </section>
      <div className="grid gap-4 md:grid-cols-3">{GROUPS.map(([g, k]) => <Card key={g}><h2 className="text-lg font-bold">{t(`info.safety.${g}`)}</h2><ul className="mt-3 grid gap-2.5">{[1, 2, 3, 4].map((n) => <li key={n} className="flex gap-2.5"><Check className="mt-1 size-4 shrink-0 text-primary" />{t(`info.safety.${k}${n}`)}</li>)}</ul></Card>)}</div>
      <p className="max-w-3xl text-sm text-muted">{t('info.safety.note')}</p>
    </div>
  );
}
