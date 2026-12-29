import { NextResponse } from 'next/server';
import {
  authorizeScorer,
  deleteMatch,
  getMatchByIdOrPublicId,
  renameMatchPlayer,
  updateMatchCustomTarget,
  updateMatchTvPrefs,
} from '@/lib/server/store';
import { recomputeMatchState } from '@/lib/scoring-engine/engine';
import { requireAdmin } from '@/lib/auth/admin';

async function resolveAuthorizedMatchId(req: Request, matchId: string) {
  const token = req.headers.get('x-scoring-token');
  const admin = await requireAdmin();

  if (admin.authorized) {
    const m = await getMatchByIdOrPublicId(matchId);
    if (!m) {
      return { error: NextResponse.json({ error: 'Match not found' }, { status: 404 }) };
    }
    return { targetMatchId: m.id };
  }

  const auth = await authorizeScorer(matchId, token);
  if (!auth.authorized || !auth.match) {
    return {
      error: NextResponse.json(
        { error: auth.reason ?? 'Unauthorized: admin login or scoring token required' },
        { status: auth.match ? 403 : 404 }
      ),
    };
  }
  return { targetMatchId: auth.match.id };
}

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

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ matchId: string }> }
) {
  const { matchId } = await params;
  const resolved = await resolveAuthorizedMatchId(req, matchId);
  if (resolved.error) return resolved.error;

  const body = await req.json().catch(() => null);
  const rename = body?.renamePlayer;
  const tvDisplayPrefs = body?.tvDisplayPrefs;
  const customTarget = body?.customTarget;

  if (
    customTarget &&
    typeof customTarget.inningsNumber === 'number' &&
    (customTarget.targetRuns === null || typeof customTarget.targetRuns === 'number')
  ) {
    const ok = await updateMatchCustomTarget(
      resolved.targetMatchId,
      customTarget.inningsNumber,
      customTarget.targetRuns
    );
    if (!ok) {
      return NextResponse.json({ error: 'Failed to update target' }, { status: 400 });
    }
    const updated = await getMatchByIdOrPublicId(resolved.targetMatchId);
    if (!updated) {
      return NextResponse.json({ error: 'Match not found' }, { status: 404 });
    }
    return NextResponse.json({ match: updated, state: recomputeMatchState(updated) });
  }

  if (tvDisplayPrefs && typeof tvDisplayPrefs === 'object') {
    const ok = await updateMatchTvPrefs(resolved.targetMatchId, tvDisplayPrefs);
    if (!ok) {
      return NextResponse.json({ error: 'Failed to save TV display settings' }, { status: 400 });
    }
    const updated = await getMatchByIdOrPublicId(resolved.targetMatchId);
    if (!updated) {
      return NextResponse.json({ error: 'Match not found' }, { status: 404 });
    }
    return NextResponse.json({ match: updated, state: recomputeMatchState(updated) });
  }

  if (!rename || typeof rename.matchPlayerId !== 'string' || typeof rename.name !== 'string') {
    return NextResponse.json({ error: 'Invalid PATCH payload' }, { status: 400 });
  }

  const ok = await renameMatchPlayer(resolved.targetMatchId, rename.matchPlayerId, rename.name);
  if (!ok) {
    return NextResponse.json({ error: 'Failed to update player name' }, { status: 400 });
  }

  const updated = await getMatchByIdOrPublicId(resolved.targetMatchId);
  if (!updated) {
    return NextResponse.json({ error: 'Match not found' }, { status: 404 });
  }
  return NextResponse.json({ match: updated, state: recomputeMatchState(updated) });
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ matchId: string }> }
) {
  const { matchId } = await params;
  const resolved = await resolveAuthorizedMatchId(req, matchId);
  if (resolved.error) return resolved.error;

  const ok = await deleteMatch(resolved.targetMatchId);
  if (!ok) {
    return NextResponse.json({ error: 'Failed to delete match' }, { status: 500 });
  }
  return NextResponse.json({ deleted: true });
}
