import { NextResponse } from 'next/server';
import { authorizeScorer, deleteMatch, getMatchByIdOrPublicId } from '@/lib/server/store';
import { recomputeMatchState } from '@/lib/scoring-engine/engine';
import { requireAdmin } from '@/lib/auth/admin';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ matchId: string }> }
) {
  const { matchId } = await params;
  const match = await getMatchByIdOrPublicId(matchId);
  if (!match) {
    return NextResponse.json({ error: 'Match not found' }, { status: 404 });
  }
  const state = recomputeMatchState(match);
  return NextResponse.json({ match, state });
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ matchId: string }> }
) {
  const { matchId } = await params;
  const token = req.headers.get('x-scoring-token');
  const admin = await requireAdmin();

  let targetMatchId: string | null = null;
  if (admin.authorized) {
    const m = await getMatchByIdOrPublicId(matchId);
    if (!m) return NextResponse.json({ error: 'Match not found' }, { status: 404 });
    targetMatchId = m.id;
  } else {
    const auth = await authorizeScorer(matchId, token);
    if (!auth.authorized || !auth.match) {
      return NextResponse.json(
        { error: auth.reason ?? 'Unauthorized: admin login or scoring token required' },
        { status: auth.match ? 403 : 404 }
      );
    }
    targetMatchId = auth.match.id;
  }

  const ok = await deleteMatch(targetMatchId);
  if (!ok) {
    return NextResponse.json({ error: 'Failed to delete match' }, { status: 500 });
  }
  return NextResponse.json({ deleted: true });
}
