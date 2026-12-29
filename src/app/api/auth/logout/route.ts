import { NextResponse } from 'next/server';
import { createSupabaseServerAuthClient } from '@/lib/auth/admin';

export async function POST() {
  const sb = await createSupabaseServerAuthClient();
  if (sb) {
    await sb.auth.signOut();
  }
  return NextResponse.json({ signedOut: true });
}
