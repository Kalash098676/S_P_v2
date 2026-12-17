import { useTranslation } from 'react-i18next';

/** Always on screen in demo mode, above every page and panel. It cannot be closed. */
export function DemoBanner() {
  const { t } = useTranslation();
  return (
    <p role="note" className="fixed inset-x-0 top-0 z-60 grid h-(--demo-h) place-items-center bg-accent px-4 text-center text-sm leading-tight font-bold text-balance text-[#14211a]">
      {t('common.demo')}
    </p>
  );
}
