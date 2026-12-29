'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

export interface AdminAuthState {
  loading: boolean;
  authenticated: boolean;
  isAdmin: boolean;
  email: string | null;
  name: string | null;
  avatarUrl: string | null;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

const DEFAULT_STATE: AdminAuthState = {
  loading: true,
  authenticated: false,
  isAdmin: false,
  email: null,
  name: null,
  avatarUrl: null,
  refresh: async () => {},
  signOut: async () => {},
};

const AdminAuthContext = createContext<AdminAuthState>(DEFAULT_STATE);

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<Omit<AdminAuthState, 'refresh' | 'signOut'>>({
    loading: true,
    authenticated: false,
    isAdmin: false,
    email: null,
    name: null,
    avatarUrl: null,
  });

  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setState({
          loading: false,
          authenticated: Boolean(data.authenticated),
          isAdmin: Boolean(data.isAdmin),
          email: data.email ?? null,
          name: data.name ?? null,
          avatarUrl: data.avatarUrl ?? null,
        });
        return;
      }
    } catch {
      // ignore offline
    }
    setState((prev) => ({ ...prev, loading: false }));
  }, []);

  const signOut = useCallback(async () => {
    const sb = getSupabaseBrowserClient();
    if (sb) await sb.auth.signOut();
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setState({
      loading: false,
      authenticated: false,
      isAdmin: false,
      email: null,
      name: null,
      avatarUrl: null,
    });
  }, []);

  useEffect(() => {
    // If Supabase fell back to /?code=... because the exact redirect URL wasn't allowlisted,
    // forward the code to /auth/callback so the session cookie is exchanged.
    if (typeof window !== 'undefined' && window.location.pathname === '/') {
      const params = new URLSearchParams(window.location.search);
      if (params.has('code')) {
        window.location.replace(`/auth/callback${window.location.search}`);
        return;
      }
    }
    refresh();
    const sb = getSupabaseBrowserClient();
    if (!sb) return;
    const {
      data: { subscription },
    } = sb.auth.onAuthStateChange(() => {
      refresh();
    });
    return () => subscription.unsubscribe();
  }, [refresh]);

  return (
    <AdminAuthContext.Provider value={{ ...state, refresh, signOut }}>
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth() {
  return useContext(AdminAuthContext);
}
