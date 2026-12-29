'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, LogOut, ShieldAlert, ShieldCheck } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { useAdminAuth } from '@/components/AdminAuthProvider';
import { CricPulseLogo } from '@/components/CricPulseLogo';
import { Button } from '@/components/ui/Button';

function LoginContent() {
  const searchParams = useSearchParams();
  const nextPath = searchParams.get('next') || '/';
  const oauthError = searchParams.get('error');

  const { loading, authenticated, isAdmin, email, name, signOut } = useAdminAuth();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(
    oauthError ? 'Google sign-in could not be completed. Please try again.' : ''
  );

  const handleGoogleLogin = async () => {
    setError('');
    setSubmitting(true);
    const sb = getSupabaseBrowserClient();
    if (!sb) {
      setError('Supabase is not configured in environment variables.');
      setSubmitting(false);
      return;
    }

    const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(
      nextPath
    )}`;
    const { error: authErr } = await sb.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo },
    });

    if (authErr) {
      setError(authErr.message);
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--cp-bg)] text-[var(--cp-text)] flex items-center justify-center p-4">
      <div className="w-full max-w-md cp-card p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between">
          <CricPulseLogo showWordmark showTagline size="md" />
          <Link
            href="/"
            className="text-xs font-semibold text-[var(--cp-text-muted)] hover:text-[var(--cp-text)] inline-flex items-center gap-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back
          </Link>
        </div>

        <div className="space-y-1">
          <h1 className="text-xl font-bold text-[var(--cp-text)]">Admin Sign In</h1>
          <p className="text-sm text-[var(--cp-text-muted)]">
            Spectators can watch live matches without signing in. Sign in with an authorized Google
            account to create, configure, score, and manage matches.
          </p>
        </div>

        {loading ? (
          <div className="p-4 rounded-lg bg-[var(--cp-surface-2)] text-xs text-[var(--cp-text-muted)]">
            Checking session...
          </div>
        ) : authenticated && isAdmin ? (
          <div className="space-y-4">
            <div className="p-4 rounded-lg bg-[var(--cp-success)]/10 border border-[var(--cp-success)]/30 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-[var(--cp-success)] shrink-0 mt-0.5" />
              <div className="text-xs space-y-0.5 min-w-0">
                <div className="font-bold text-[var(--cp-text)] truncate">{name}</div>
                <div className="text-[var(--cp-text-muted)] truncate">{email}</div>
                <div className="text-[var(--cp-success)] font-semibold pt-1">
                  Signed in as Admin
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <Link
                href={nextPath}
                className="min-h-[44px] flex-1 inline-flex items-center justify-center rounded-lg bg-[var(--cp-primary)] text-[var(--cp-primary-fg)] text-sm font-semibold"
              >
                Continue to App
              </Link>
              <Button variant="outline" onClick={signOut}>
                <LogOut className="w-4 h-4" /> Sign Out
              </Button>
            </div>
          </div>
        ) : authenticated && !isAdmin ? (
          <div className="space-y-4">
            <div className="p-4 rounded-lg bg-[var(--cp-danger)]/10 border border-[var(--cp-danger)]/30 flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-[var(--cp-danger)] shrink-0 mt-0.5" />
              <div className="text-xs space-y-1">
                <div className="font-bold text-[var(--cp-danger)]">You are not authorized</div>
                <div className="text-[var(--cp-text-muted)]">
                  Signed in as <strong>{email}</strong>, which is not authorized as an Admin. Ask an
                  existing Admin to add your Gmail, or browse live matches as a spectator.
                </div>
              </div>
            </div>
            <Button variant="outline" className="w-full" onClick={signOut}>
              <LogOut className="w-4 h-4" /> Sign Out & Switch Account
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <Button
              type="button"
              size="lg"
              className="w-full"
              disabled={submitting}
              onClick={handleGoogleLogin}
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                />
              </svg>
              {submitting ? 'Redirecting to Google...' : 'Continue with Google'}
            </Button>
            {error && (
              <div className="text-xs font-semibold text-[var(--cp-danger)]">{error}</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={<div className="p-8 text-sm text-[var(--cp-text-muted)]">Loading sign-in...</div>}
    >
      <LoginContent />
    </Suspense>
  );
}
