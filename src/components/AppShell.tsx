'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  BarChart3,
  History,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  PlusCircle,
  Settings,
  ShieldCheck,
  Sliders,
  Trophy,
  Users,
  UserCheck,
} from 'lucide-react';
import { getPendingEvents } from '@/lib/offline/idb';
import { flushPendingEvents, registerSyncListeners } from '@/lib/offline/sync-manager';
import { ThemeSwitcher } from './ThemeSwitcher';
import { SyncStatusBadge } from './ui/SyncStatusBadge';
import { ResponsiveDialog } from './ui/ResponsiveDialog';
import { CricPulseLogo } from './CricPulseLogo';
import { useAdminAuth } from './AdminAuthProvider';

const NAV_ITEMS = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard, adminOnly: false },
  { href: '/matches/new', label: 'New Match', icon: PlusCircle, adminOnly: true },
  { href: '/matches', label: 'Live & Matches', icon: Activity, adminOnly: false },
  { href: '/presets', label: 'Presets', icon: Sliders, adminOnly: true },
  { href: '/teams', label: 'Teams', icon: Users, adminOnly: true },
  { href: '/players', label: 'Players', icon: UserCheck, adminOnly: true },
  { href: '/tournaments', label: 'Tournaments', icon: Trophy, adminOnly: false },
  { href: '/stats', label: 'Statistics', icon: BarChart3, adminOnly: false },
  { href: '/venues', label: 'Venues', icon: MapPin, adminOnly: true },
  { href: '/history', label: 'History', icon: History, adminOnly: false },
  { href: '/settings', label: 'Settings', icon: Settings, adminOnly: true },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { isAdmin, email, signOut } = useAdminAuth();
  const [online, setOnline] = useState(true);
  const [pendingCount, setPendingCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const visibleNavItems = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);

  const isFullscreen = pathname?.includes('/fullscreen');
  const isScorer = pathname?.endsWith('/score');
  const isAuthPage = pathname === '/admin' || pathname === '/login';

  useEffect(() => {
    setOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => regs.forEach((r) => r.unregister()))
        .catch(() => {});
    }
    if ('caches' in window) {
      caches
        .keys()
        .then((keys) => keys.forEach((k) => caches.delete(k)))
        .catch(() => {});
    }

    const refreshPending = () => {
      getPendingEvents()
        .then((evs) => setPendingCount(evs.length))
        .catch(() => {});
    };

    refreshPending();
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const unsubSync = registerSyncListeners(() => refreshPending());
    const interval = setInterval(refreshPending, 4000);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      unsubSync();
      clearInterval(interval);
    };
  }, []);

  const handleManualSync = async () => {
    setSyncing(true);
    await flushPendingEvents();
    const evs = await getPendingEvents().catch(() => []);
    setPendingCount(evs.length);
    setSyncing(false);
  };

  if (isFullscreen || isScorer || isAuthPage) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen md:h-screen md:overflow-hidden flex flex-col md:flex-row bg-[var(--cp-bg)] text-[var(--cp-text)]">
      {/* Desktop Collapsible Sidebar (fixed height, never scrolls with page) */}
      <aside
        className={`no-print hidden md:flex md:flex-col md:h-screen bg-[var(--cp-surface)] text-[var(--cp-text)] shrink-0 border-r border-[var(--cp-border)] transition-all duration-150 ${
          collapsed ? 'md:w-[72px]' : 'md:w-64'
        }`}
      >
        <div
          className={`border-b border-[var(--cp-border)] flex items-center ${
            collapsed
              ? 'flex-col justify-center py-3 px-2 gap-2'
              : 'h-16 px-4 justify-between gap-2'
          }`}
        >
          <Link href="/" className="flex items-center min-w-0">
            <CricPulseLogo showWordmark={!collapsed} showTagline={!collapsed} size="md" />
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-2 rounded-lg hover:bg-[var(--cp-surface-2)] text-[var(--cp-text-muted)] cursor-pointer"
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        <nav className="flex-1 p-2.5 space-y-1 overflow-y-auto">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/'
                ? pathname === '/'
                : pathname === item.href ||
                  (item.href !== '/matches' && pathname?.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors min-h-[42px] ${
                  active
                    ? 'bg-[var(--cp-primary)] text-[var(--cp-primary-fg)] font-semibold'
                    : 'text-[var(--cp-text-muted)] hover:bg-[var(--cp-surface-2)] hover:text-[var(--cp-text)]'
                } ${collapsed ? 'justify-center px-0' : ''}`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        {/* Desktop Sidebar Footer: Admin Auth (only shown when signed in as Admin) */}
        {isAdmin && (
          <div className="p-3 border-t border-[var(--cp-border)] shrink-0">
            <div className="flex items-center justify-between gap-2">
              {!collapsed && (
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-[var(--cp-success)] flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" /> Admin
                  </div>
                  <div className="text-[11px] text-[var(--cp-text-muted)] truncate">{email}</div>
                </div>
              )}
              <button
                type="button"
                onClick={signOut}
                title="Sign Out"
                aria-label="Sign Out"
                className="min-h-[38px] min-w-[38px] p-2 rounded-lg hover:bg-[var(--cp-surface-2)] text-[var(--cp-text-muted)] hover:text-[var(--cp-danger)] flex items-center justify-center cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col md:h-full md:overflow-hidden">
        {/* Desktop Top Header */}
        <header className="no-print hidden md:flex h-16 shrink-0 px-6 bg-[var(--cp-surface)] border-b border-[var(--cp-border)] items-center justify-between gap-4">
          <div className="text-xs font-medium text-[var(--cp-text-muted)]">
            Configurable Cricket Scoring & Live Match Platform
          </div>
          <div className="flex items-center gap-3">
            <SyncStatusBadge
              online={online}
              syncing={syncing}
              pendingCount={pendingCount}
              onSyncClick={handleManualSync}
            />
            <ThemeSwitcher />
          </div>
        </header>

        {/* Mobile Compact Top Header (fixed on mobile so it never scrolls) */}
        <header className="no-print md:hidden fixed top-0 inset-x-0 h-14 bg-[var(--cp-surface)] text-[var(--cp-text)] px-3 flex items-center justify-between border-b border-[var(--cp-border)] z-30">
          <Link href="/" className="flex items-center min-w-0">
            <CricPulseLogo showWordmark size="sm" />
          </Link>
          <div className="flex items-center gap-1.5">
            <SyncStatusBadge
              online={online}
              syncing={syncing}
              pendingCount={pendingCount}
              onSyncClick={handleManualSync}
              compact
            />
            <ThemeSwitcher compact />
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 min-w-0 md:overflow-y-auto pt-14 md:pt-0 pb-20 md:pb-8">
          <div className="max-w-7xl mx-auto p-3 sm:p-5 md:p-8">{children}</div>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="no-print md:hidden fixed bottom-0 inset-x-0 bg-[var(--cp-surface)] text-[var(--cp-text-muted)] border-t border-[var(--cp-border)] flex justify-around items-center py-1 z-30 pb-[env(safe-area-inset-bottom)]"
      >
        {(isAdmin
          ? [
              { href: '/', label: 'Home', icon: LayoutDashboard },
              { href: '/matches', label: 'Matches', icon: Activity },
              { href: '/matches/new', label: 'Create', icon: PlusCircle },
              { href: '/presets', label: 'Presets', icon: Sliders },
            ]
          : [
              { href: '/', label: 'Home', icon: LayoutDashboard },
              { href: '/matches', label: 'Live', icon: Activity },
              { href: '/stats', label: 'Stats', icon: BarChart3 },
              { href: '/history', label: 'History', icon: History },
            ]
        ).map((item) => {
          const Icon = item.icon;
          const active = item.href === '/' ? pathname === '/' : pathname?.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`min-h-[48px] min-w-[56px] flex flex-col items-center justify-center gap-0.5 text-[11px] px-2 py-1 rounded-lg ${
                active ? 'text-[var(--cp-primary)] font-semibold' : 'text-[var(--cp-text-muted)]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="min-h-[48px] min-w-[56px] flex flex-col items-center justify-center gap-0.5 text-[11px] px-2 py-1 text-[var(--cp-text-muted)]"
        >
          <Menu className="w-4 h-4" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile More Drawer */}
      <ResponsiveDialog
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        title="Navigation"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === '/' ? pathname === '/' : pathname?.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`min-h-[44px] flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium border ${
                    active
                      ? 'bg-[var(--cp-primary)] text-[var(--cp-primary-fg)] border-transparent'
                      : 'bg-[var(--cp-surface-2)] text-[var(--cp-text)] border-[var(--cp-border)]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>
          {isAdmin && (
            <div className="pt-3 border-t border-[var(--cp-border)]">
              <button
                type="button"
                onClick={() => {
                  signOut();
                  setMobileMenuOpen(false);
                }}
                className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-lg border border-[var(--cp-border)] text-sm font-semibold text-[var(--cp-danger)]"
              >
                <LogOut className="w-4 h-4" /> Sign Out ({email})
              </button>
            </div>
          )}
        </div>
      </ResponsiveDialog>
    </div>
  );
}
