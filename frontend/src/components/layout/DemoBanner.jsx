import { useTranslation } from 'react-i18next';
import { DEMO_MODE } from '@/lib/config.js';
import { cn } from '@/lib/utils.js';

/** Always on screen in demo mode, above every page and panel. It cannot be closed. */
export function DemoBanner() {
  const { t } = useTranslation();
  return (
    <p role="note" className="fixed inset-x-0 top-0 z-60 grid h-(--demo-h) place-items-center bg-accent px-4 text-center text-sm leading-tight font-bold text-balance text-[#14211a]">
      {t('common.demo')}
    </p>
  );
}

/** Marks numbers as demo data. Shows nothing outside demo mode. */
export function DemoBadge({ className }) {
  const { t } = useTranslation();
  return DEMO_MODE ? <span className={cn('inline-flex items-center rounded-full bg-accent px-2.5 py-0.5 text-xs font-bold text-[#14211a]', className)}>{t('common.demoBadge')}</span> : null;
}
