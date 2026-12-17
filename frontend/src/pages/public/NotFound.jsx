import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useDocumentTitle } from '@/components/layout/PageTitle.jsx';
import { Button } from '@/components/ui/button.jsx';

export default function NotFound() {
  const { t } = useTranslation();
  useDocumentTitle(t('common.notFoundTitle'));
  return (
    <div className="container-page grid min-h-[60vh] place-items-center text-center">
      <div>
        <p className="tabular font-display text-7xl font-extrabold text-accent-ink">404</p>
        <h1 className="mt-4 text-3xl font-bold">{t('common.notFoundTitle')}</h1>
        <p className="mt-3 text-muted">{t('common.notFoundText')}</p>
        <Button asChild className="mt-7"><Link to="/">{t('common.backHome')}</Link></Button>
      </div>
    </div>
  );
}
