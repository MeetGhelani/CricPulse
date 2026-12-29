import { NextResponse } from 'next/server';
import { getAdminEmails, isEnvAdminEmail, requireAdmin } from '@/lib/auth/admin';
import { getSupabaseAdminClient } from '@/lib/supabase/server';

export async function GET() {
  const admin = await requireAdmin();
  if (!admin.authorized) {
    return NextResponse.json({ error: admin.error }, { status: admin.status });
  }

  const envAdmins = getAdminEmails().map((email) => ({
    email,
    source: 'env' as const,
    addedBy: 'Environment',
  }));

  const sb = getSupabaseAdminClient();
  let dbAdmins: Array<{ email: string; source: 'db'; addedBy: string }> = [];
  if (sb) {
    const { data, error } = await sb
      .from('admin_users')
      .select('email, added_by')
      .order('created_at', { ascending: false });
    if (!error && data) {
      dbAdmins = data
        .filter((r) => !isEnvAdminEmail(r.email))
        .map((r) => ({
          email: r.email,
          source: 'db' as const,
          addedBy: r.added_by ?? 'Admin',
        }));
    }
  }

  return NextResponse.json({ admins: [...envAdmins, ...dbAdmins] });
}

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin.authorized) {
    return NextResponse.json({ error: admin.error }, { status: admin.status });
  }

  const body = await req.json();
  const email = String(body.email || '').trim().toLowerCase();
  if (!email || !email.includes('@')) {
    return NextResponse.json({ error: 'Valid Gmail address is required' }, { status: 400 });
  }

  const sb = getSupabaseAdminClient();
  if (!sb) {
    return NextResponse.json(
      { error: 'Supabase is not configured. Add email to ADMIN_EMAILS instead.' },
      { status: 400 }
    );
  }

  const { error } = await sb.from('admin_users').upsert(
    {
      email,
      added_by: admin.user.email,
    },
    { onConflict: 'email' }
  );

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ added: true, email }, { status: 201 });
}

export async function DELETE(req: Request) {
  const admin = await requireAdmin();
  if (!admin.authorized) {
    return NextResponse.json({ error: admin.error }, { status: admin.status });
  }

  const { searchParams } = new URL(req.url);
  const email = String(searchParams.get('email') || '').trim().toLowerCase();
  if (!email) {
    return NextResponse.json({ error: 'Email is required' }, { status: 400 });
  }
  if (isEnvAdminEmail(email)) {
    return NextResponse.json(
      { error: 'Primary ADMIN_EMAILS accounts cannot be removed from UI' },
      { status: 400 }
    );
  }

  const sb = getSupabaseAdminClient();
  if (!sb) {
    return NextResponse.json({ error: 'Supabase not configured' }, { status: 400 });
  }

  const { error } = await sb.from('admin_users').delete().eq('email', email);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ deleted: true });
}
