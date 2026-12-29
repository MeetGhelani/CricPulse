import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export interface AdminUserInfo {
  authenticated: boolean;
  isAdmin: boolean;
  email: string | null;
  name: string | null;
  avatarUrl: string | null;
}

export function getAdminEmails(): string[] {
  const raw = process.env.ADMIN_EMAILS || '';
  return raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const allowlist = getAdminEmails();
  if (allowlist.length === 0) return false;
  return allowlist.includes(email.trim().toLowerCase());
}

export async function createSupabaseServerAuthClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;

  const cookieStore = await cookies();
  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Server Component render cannot set cookies; middleware/route handlers can.
        }
      },
    },
  });
}

export async function getServerUser(): Promise<AdminUserInfo> {
  const sb = await createSupabaseServerAuthClient();
  if (!sb) {
    return { authenticated: false, isAdmin: false, email: null, name: null, avatarUrl: null };
  }

  const {
    data: { user },
  } = await sb.auth.getUser();

  if (!user) {
    return { authenticated: false, isAdmin: false, email: null, name: null, avatarUrl: null };
  }

  const email = user.email ?? null;
  const meta = (user.user_metadata ?? {}) as Record<string, string | undefined>;
  return {
    authenticated: true,
    isAdmin: isAdminEmail(email),
    email,
    name: meta.full_name ?? meta.name ?? email,
    avatarUrl: meta.avatar_url ?? meta.picture ?? null,
  };
}

export async function requireAdmin(): Promise<{
  authorized: boolean;
  status: number;
  user: AdminUserInfo;
  error?: string;
}> {
  const user = await getServerUser();
  if (!user.authenticated) {
    return { authorized: false, status: 401, user, error: 'Admin sign-in required' };
  }
  if (!user.isAdmin) {
    return {
      authorized: false,
      status: 403,
      user,
      error: 'Access denied: your Google account is not in ADMIN_EMAILS',
    };
  }
  return { authorized: true, status: 200, user };
}
