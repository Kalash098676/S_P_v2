import { useTranslation } from 'react-i18next';
import { PageTitle } from '@/components/layout/PageTitle.jsx';

/** page: "privacy" or "terms" */
export default function Legal({ page }) {
  const { t } = useTranslation();
  return (
    <article className="container-page max-w-3xl pt-10">
      <PageTitle title={t(`info.${page}.title`)} />
      <p className="mt-3 rounded-control bg-accent-soft p-3 text-sm font-medium text-accent-ink">{t('info.draft')}</p>
      {[1, 2, 3, 4, 5, 6].map((n) => <section key={n} className="mt-8"><h2 className="text-xl font-bold">{t(`info.${page}.h${n}`)}</h2><p className="mt-2 text-muted">{t(`info.${page}.t${n}`)}</p></section>)}
    </article>
  );
}
