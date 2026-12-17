import type { ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { ChevronRight, ClipboardList, Heart, LayoutDashboard, Map, Settings, User, Zap } from 'lucide-react';
import { useStore } from '../lib/store';
import { cx } from './ui';

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2" aria-label="AutoHelp KG">
      <span className="grid size-9 place-items-center rounded-xl bg-accent text-ink"><Zap className="size-5 fill-ink" /></span>
      <span className="text-lg font-extrabold tracking-tight">AutoHelp <span className="text-accent">KG</span></span>
    </Link>
  );
}

export default function Layout({ children }: { children: ReactNode }) {
  const { t, order, user } = useStore();
  const { pathname } = useLocation();
  const isProvider = user?.role === 'provider';
  const tabs = isProvider
    ? [
        { to: '/dashboard', icon: LayoutDashboard, label: t('jobs') },
        { to: '/profile', icon: User, label: t('profile') },
        { to: '/settings', icon: Settings, label: t('settings') },
      ]
    : [
        { to: '/', icon: Map, label: t('home') },
        { to: '/history', icon: ClipboardList, label: t('history') },
        { to: '/favorites', icon: Heart, label: t('favorites') },
        { to: '/profile', icon: User, label: t('profile') },
      ];
  // Clients also reach the provider dashboard and settings from the sidebar (the dashboard doubles as a demo of the other side).
  const extra = isProvider ? [] : [
    { to: '/dashboard', icon: LayoutDashboard, label: t('dashboard') },
    { to: '/settings', icon: Settings, label: t('settings') },
  ];
  const showTabs = [...tabs, ...extra].some(({ to }) => to === pathname);
  const banner = !isProvider && order && !['/offers', '/tracking'].includes(pathname) && !pathname.startsWith('/chat') && !pathname.startsWith('/provider');

  return (
    <div className="min-h-dvh md:flex">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-1 border-r border-white/5 p-5 md:flex">
        <div className="mb-6"><Logo /></div>
        {[...tabs, ...extra].map(({ to, icon: Icon, label }) => (
          <NavLink key={to} to={to} end className={({ isActive }) => cx('flex items-center gap-3 rounded-2xl px-4 py-3 font-bold transition', isActive ? 'bg-card text-accent' : 'text-muted hover:text-white')}>
            <Icon className="size-5" />{label}
          </NavLink>
        ))}
      </aside>
      <main className={cx('mx-auto w-full min-w-0 max-w-6xl flex-1 px-4 pt-4 md:px-8 md:pt-6', showTabs || banner ? 'pb-44 md:pb-24' : 'pb-8')}>
        {children}
      </main>
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 md:left-64">
        {banner && (
          <Link to={order.status === 'searching' ? '/offers' : '/tracking'} className="animate-rise pointer-events-auto mx-auto mb-2 flex w-[calc(100%-2rem)] max-w-md items-center gap-3 rounded-2xl bg-accent px-4 py-3 font-bold text-ink shadow-xl shadow-black/50">
            <span className="size-2.5 animate-shimmer rounded-full bg-ink" />
            <span className="min-w-0 flex-1 truncate">{t(`st_${order.status}`)}</span>
            <ChevronRight className="size-5" />
          </Link>
        )}
        {showTabs && (
          <nav className={cx('pointer-events-auto grid border-t border-white/10 bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden', tabs.length === 3 ? 'grid-cols-3' : 'grid-cols-4')}>
            {tabs.map(({ to, icon: Icon, label }) => (
              <NavLink key={to} to={to} end className={({ isActive }) => cx('flex flex-col items-center gap-1 py-2.5 text-[11px] font-bold transition', isActive ? 'text-accent' : 'text-muted')}>
                <Icon className="size-5" />{label}
              </NavLink>
            ))}
          </nav>
        )}
      </div>
    </div>
  );
}
