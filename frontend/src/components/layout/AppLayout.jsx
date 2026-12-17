import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { LogOut, Menu } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button.jsx';
import { Sheet } from '@/components/ui/sheet.jsx';
import { PageTransition } from '@/components/motion/index.jsx';
import { ChatButton } from '@/features/ai/ChatButton.jsx';
import { NotificationBell } from '@/features/live/NotificationBell.jsx';
import { useAuth } from '@/features/auth/AuthContext.jsx';
import { toastError } from '@/lib/errors.js';
import { cn } from '@/lib/utils.js';
import { Logo } from './Logo.jsx';
import { Toggles } from './Toggles.jsx';
import { NAV } from './navItems.js';

function NavList({ items, onNavigate }) {
  const { t } = useTranslation();
  return (
    <ul className="grid gap-1">
      {items.map(({ to, key, icon: Icon, end }) => (
        <li key={to}>
          <NavLink to={to} end={end} onClick={onNavigate} className={({ isActive }) => cn('flex min-h-11 items-center gap-3 rounded-control px-3.5 text-[.95rem] font-medium text-muted transition-colors hover:bg-raised hover:text-ink', isActive && 'bg-soft font-semibold text-primary hover:bg-soft hover:text-primary')}>
            <Icon className="size-5 shrink-0" />{t(key)}
          </NavLink>
        </li>
      ))}
    </ul>
  );
}

export function AppLayout() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const items = NAV[user.role];
  const tabs = items.slice(0, 4);
  const signOut = <Button variant="ghost" className="justify-start text-muted" onClick={() => logout().catch(toastError)}><LogOut />{t('common.logout')}</Button>;
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16.5rem_1fr]">
      <a href="#main" className="sr-only z-50 rounded-control bg-primary px-4 py-2 text-on-primary focus:not-sr-only focus:fixed focus:top-[calc(var(--demo-h,0px)+0.75rem)] focus:left-3">{t('common.skip')}</a>
      <aside className="sticky top-(--demo-h,0px) hidden h-[calc(100dvh-var(--demo-h,0px))] flex-col border-r border-line bg-surface p-4 lg:flex">
        <div className="px-2 py-3"><Logo to="/app" /></div>
        <nav aria-label={t('nav.main')} className="no-scrollbar mt-4 flex-1 overflow-y-auto"><NavList items={items} /></nav>
        {signOut}
      </aside>
      <div className="min-w-0">
        <header className="sticky top-(--demo-h,0px) z-30 flex h-16 items-center gap-1 border-b border-line bg-bg/90 px-4 backdrop-blur-md sm:px-6">
          <div className="lg:hidden"><Logo to="/app" /></div>
          <div className="ml-auto flex items-center"><Toggles /><NotificationBell /></div>
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setOpen(true)} aria-label={t('common.menu')}><Menu /></Button>
        </header>
        <main id="main" tabIndex={-1} className="px-4 py-6 pb-28 outline-none sm:px-6 lg:px-10 lg:py-9"><PageTransition key={pathname}><Outlet /></PageTransition></main>
      </div>
      <nav aria-label={t('nav.main')} className="fixed inset-x-0 bottom-0 z-30 grid auto-cols-fr grid-flow-col border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
        {tabs.map(({ to, key, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => cn('grid min-h-15 place-content-center justify-items-center gap-0.5 px-1 text-xs font-medium text-muted', isActive && 'text-primary')}>
            <Icon className="size-5.5" /><span className="max-w-20 truncate">{t(key)}</span>
          </NavLink>
        ))}
      </nav>
      <ChatButton />
      <Sheet open={open} onOpenChange={setOpen} title={user.ngo?.orgName ?? user.name}>
        <nav aria-label={t('common.menu')} className="-mx-1 flex-1 overflow-y-auto px-1"><NavList items={items} onNavigate={() => setOpen(false)} /></nav>
        {signOut}
      </Sheet>
    </div>
  );
}
