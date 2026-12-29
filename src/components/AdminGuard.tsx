'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Lock, LogIn } from 'lucide-react';
import { useAdminAuth } from './AdminAuthProvider';

export function AdminGuard({
  children,
  title = 'Admin Access Required',
}: {
  children: React.ReactNode;
  title?: string;
}) {
  const { loading, isAdmin, authenticated, email } = useAdminAuth();
  const pathname = usePathname();

  if (loading) {
    return (
      <div className="p-8 text-sm text-[var(--cp-text-muted)]">Verifying admin access...</div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-md mx-auto my-8 cp-card p-6 sm:p-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-xl bg-[var(--cp-primary)]/15 text-[var(--cp-primary)] flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h1 className="text-lg font-bold text-[var(--cp-text)]">{title}</h1>
          <p className="text-xs text-[var(--cp-text-muted)]">
            {authenticated
              ? `Signed in as ${email}, which does not have admin privileges.`
              : 'Sign in with an authorized Google Admin account to manage matches, teams, players, and settings.'}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 pt-2">
          <Link
            href={`/admin?next=${encodeURIComponent(pathname || '/')}`}
            className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[var(--cp-primary)] text-[var(--cp-primary-fg)] text-sm font-semibold"
          >
            <LogIn className="w-4 h-4" />
            Admin Google Sign In
          </Link>
          <Link
            href="/matches"
            className="min-h-[44px] inline-flex items-center justify-center px-4 py-2 rounded-lg border border-[var(--cp-border)] text-sm font-semibold"
          >
            Watch Matches
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
