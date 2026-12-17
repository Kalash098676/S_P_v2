import { useTranslation } from 'react-i18next';
import { InfoTip } from '@/components/ui/info-tip.jsx';
import { DEMO_MODE } from '@/lib/config.js';

/** One quiet line for the footer while sample data is in the database. */
export function DemoLine() {
  const { t } = useTranslation();
  return DEMO_MODE ? <p className="text-sm text-muted">{t('common.sample')}</p> : null;
}

/** The same message behind a small icon, next to the numbers themselves. */
export function DemoTip() {
  const { t } = useTranslation();
  return DEMO_MODE ? <InfoTip label={t('common.sampleAbout')}>{t('common.sample')}</InfoTip> : null;
}
