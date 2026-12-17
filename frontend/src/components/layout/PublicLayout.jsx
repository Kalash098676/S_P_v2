import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { Menu } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { Sheet } from '@/components/ui/sheet.jsx';
import { PageTransition } from '@/components/motion/index.jsx';
import { useAuth } from '@/features/auth/AuthContext.jsx';
import { cn } from '@/lib/utils.js';
import { Logo } from './Logo.jsx';
import { Toggles } from './Toggles.jsx';

const LINKS = [['/how-it-works', 'how'], ['/map', 'map'], ['/leaderboard', 'leaderboard'], ['/food-safety', 'safety']];
const linkClass = ({ isActive }) => cn('rounded-control px-3 py-2.5 text-sm font-medium transition-colors hover:bg-raised', isActive && 'text-primary');

export function PublicLayout() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const signedIn = useAuth().status === 'in';
  return (
    <div className="isolate flex min-h-dvh flex-col">
      <a href="#main" className="sr-only z-50 rounded-control bg-primary px-4 py-2 text-on-primary focus:not-sr-only focus:fixed focus:top-3 focus:left-3">{t('common.skip')}</a>
      <header className="sticky top-3 z-40 mx-auto w-full max-w-[76rem] px-3">
        <div className="glass flex h-16 items-center gap-1 rounded-card px-4 shadow-card">
          <Logo />
          <nav aria-label={t('nav.main')} className="mx-auto hidden lg:flex">
            {LINKS.map(([to, k]) => <NavLink key={to} to={to} className={linkClass}>{t(`nav.${k}`)}</NavLink>)}
          </nav>
          <div className="ml-auto flex items-center gap-1 lg:ml-0">
            <Toggles />
            {signedIn ? (
              <Button asChild className="hidden sm:inline-flex"><Link to="/app">{t('common.dashboard')}</Link></Button>
            ) : (
              <>
                <Button asChild variant="ghost" className="hidden sm:inline-flex"><Link to="/login">{t('common.login')}</Link></Button>
                <Button asChild className="hidden sm:inline-flex"><Link to="/register">{t('common.register')}</Link></Button>
              </>
            )}
            <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setOpen(true)} aria-label={t('common.menu')}><Menu /></Button>
          </div>
        </div>
      </header>
      <Sheet open={open} onOpenChange={setOpen} title={t('common.menu')}>
        <nav aria-label={t('common.menu')} className="grid gap-1" onClick={() => setOpen(false)}>
          {LINKS.map(([to, k]) => <NavLink key={to} to={to} className={linkClass}>{t(`nav.${k}`)}</NavLink>)}
          {signedIn ? (
            <Button asChild className="mt-4"><Link to="/app">{t('common.dashboard')}</Link></Button>
          ) : (
            <>
              <Button asChild variant="outline" className="mt-4"><Link to="/login">{t('common.login')}</Link></Button>
              <Button asChild><Link to="/register">{t('common.register')}</Link></Button>
            </>
          )}
        </nav>
      </Sheet>
      <main id="main" tabIndex={-1} className="flex-1 outline-none"><PageTransition key={pathname}><Outlet /></PageTransition></main>
      <footer className="mt-24 border-t border-line bg-surface">
        <div className="container-page flex flex-col gap-6 py-10 md:flex-row md:items-center md:justify-between">
          <div className="max-w-sm"><Logo /><p className="mt-3 text-sm text-muted">{t('landing.footer')}</p></div>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-1">
            {[...LINKS, ['/privacy', 'privacy'], ['/terms', 'terms']].map(([to, k]) => <Link key={to} to={to} className="rounded-control px-3 py-2.5 text-sm text-muted hover:text-ink">{t(`nav.${k}`)}</Link>)}
          </nav>
        </div>
      </footer>
    </div>
  );
}
