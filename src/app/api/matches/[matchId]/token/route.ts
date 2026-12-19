import { NextResponse } from 'next/server';
import { authorizeScorer, rotateOrRevokeToken } from '@/lib/server/store';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ matchId: string }> }
) {
  const { matchId } = await params;
  const body = await req.json();
  const mode = body.mode as 'verify' | 'rotate' | 'revoke' | 'transfer_session';
  const token = String(body.token || req.headers.get('x-scoring-token') || '');
  const deviceId = body.deviceId ? String(body.deviceId) : undefined;

  if (mode === 'verify') {
    const auth = await authorizeScorer(matchId, token, deviceId);
    if (!auth.authorized) {
      return NextResponse.json({ authorized: false, error: auth.reason }, { status: 403 });
    }
    return NextResponse.json({ authorized: true });
  }

  const res = await rotateOrRevokeToken(matchId, token, mode, deviceId);
  if (!res.ok) {
    return NextResponse.json({ error: res.error ?? 'Failed' }, { status: 403 });
  }
  return NextResponse.json(res);
}
