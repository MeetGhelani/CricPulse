import { NextResponse } from 'next/server';
import { applyDeliveryAction, authorizeScorer, getMatchByIdOrPublicId } from '@/lib/server/store';
import {
  deliveryInputSchema,
  doubleTroubleNominationSchema,
} from '@/lib/validation/schemas';
import { recomputeMatchState } from '@/lib/scoring-engine/engine';
import { requireAdmin } from '@/lib/auth/admin';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ matchId: string }> }
) {
  const { matchId } = await params;
  const token = req.headers.get('x-scoring-token');
  const deviceId = req.headers.get('x-device-id') ?? undefined;

  const admin = await requireAdmin();
  if (admin.authorized) {
    const match = await getMatchByIdOrPublicId(matchId);
    if (!match) {
      return NextResponse.json({ error: 'Match not found' }, { status: 404 });
    }
  } else {
    const auth = await authorizeScorer(matchId, token, deviceId);
    if (!auth.authorized || !auth.match) {
      return NextResponse.json(
        { error: auth.reason ?? 'Unauthorized scorer' },
        { status: auth.match ? 403 : 404 }
      );
    }
  }

  try {
    const body = await req.json();
    const action = body.action as
      | 'record_delivery'
      | 'void_delivery'
      | 'edit_delivery'
      | 'nominate_double_trouble';
    const idempotencyKey = String(body.idempotencyKey || '');

    if (!idempotencyKey) {
      return NextResponse.json({ error: 'Missing idempotencyKey' }, { status: 400 });
    }

    if (action === 'record_delivery') {
      const validated = deliveryInputSchema.parse(body.payload);
      const res = await applyDeliveryAction(matchId, action, idempotencyKey, validated);
      if (res.status === 409) {
        return NextResponse.json(
          { duplicate: true, match: res.match, state: res.match ? recomputeMatchState(res.match) : null },
          { status: 409 }
        );
      }
      return NextResponse.json({
        match: res.match,
        state: res.match ? recomputeMatchState(res.match) : null,
      });
    }

    if (action === 'void_delivery' || action === 'edit_delivery') {
      const res = await applyDeliveryAction(matchId, action, idempotencyKey, body.payload);
      if (res.status !== 200 || !res.match) {
        return NextResponse.json({ error: res.error ?? 'Failed' }, { status: res.status });
      }
      return NextResponse.json({
        match: res.match,
        state: recomputeMatchState(res.match),
      });
    }

    if (action === 'nominate_double_trouble') {
      const validated = doubleTroubleNominationSchema.parse(body.payload);
      const res = await applyDeliveryAction(matchId, action, idempotencyKey, validated);
      if (res.status === 409) {
        return NextResponse.json(
          { duplicate: true, match: res.match, state: res.match ? recomputeMatchState(res.match) : null },
          { status: 409 }
        );
      }
      if (res.status !== 200 || !res.match) {
        return NextResponse.json({ error: res.error ?? 'Invalid nomination' }, { status: res.status });
      }
      return NextResponse.json({
        match: res.match,
        state: recomputeMatchState(res.match),
      });
    }

    return NextResponse.json({ error: 'Unsupported action' }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Invalid delivery payload' },
      { status: 400 }
    );
  }
}
