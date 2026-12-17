import { Outlet, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Logo } from '@/components/layout/Logo.jsx';
import { Toggles } from '@/components/layout/Toggles.jsx';
import { useDocumentTitle } from '@/components/layout/PageTitle.jsx';
import { RescueScene } from '@/features/landing/RescueRide.jsx';
import { PageTransition } from '@/components/motion/index.jsx';

export function AuthLayout() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <div className="flex flex-col px-5 py-5 sm:px-10">
        <header className="flex items-center justify-between"><Logo /><div className="flex"><Toggles /></div></header>
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10"><PageTransition key={pathname}><Outlet /></PageTransition></main>
      </div>
      <aside className="sticky top-(--demo-h,0px) hidden h-[calc(100dvh-var(--demo-h,0px))] overflow-hidden lg:block">
        <RescueScene still />
        <p className="relative max-w-md p-14 pt-20 font-display text-4xl leading-tight font-bold text-[#ecf3ee]">{t('auth.aside')}</p>
      </aside>
    </div>
  );
}

/** page: the browser tab title, when the heading is a greeting. */
export function AuthHeading({ title, page = title, children }) {
  useDocumentTitle(page);
  return <div className="mb-7"><h1 className="text-3xl font-extrabold">{title}</h1>{children && <p className="mt-2 text-muted">{children}</p>}</div>;
}
