import { Outlet, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Logo } from '@/components/layout/Logo.jsx';
import { Toggles } from '@/components/layout/Toggles.jsx';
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
      <aside className="sticky top-0 hidden h-dvh overflow-hidden bg-[#0e3a25] lg:block">
        <img src="/globe-fallback.svg" alt="" loading="lazy" className="absolute -right-40 -bottom-48 w-[46rem] max-w-none opacity-70" />
        <p className="relative max-w-md p-14 pt-24 font-display text-4xl leading-tight font-extrabold text-[#ecf3ee]">{t('auth.aside')}</p>
      </aside>
    </div>
  );
}

export const AuthHeading = ({ title, children }) => (
  <div className="mb-7"><h1 className="text-3xl font-extrabold">{title}</h1>{children && <p className="mt-2 text-muted">{children}</p>}</div>
);
