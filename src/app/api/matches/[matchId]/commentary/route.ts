import { NextResponse } from 'next/server';
import { addManualCommentary, authorizeScorer } from '@/lib/server/store';
import { requireAdmin } from '@/lib/auth/admin';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ matchId: string }> }
) {
  const { matchId } = await params;
  const token = req.headers.get('x-scoring-token');
  const admin = await requireAdmin();
  if (!admin.authorized) {
    const auth = await authorizeScorer(matchId, token);
    if (!auth.authorized) {
      return NextResponse.json({ error: auth.reason ?? 'Unauthorized' }, { status: 403 });
    }
  }
  const body = await req.json();
  const description = String(body.description || '').trim();
  if (!description) {
    return NextResponse.json({ error: 'Commentary text is required' }, { status: 400 });
  }
  const match = await addManualCommentary(matchId, description, body.inningsNumber);
  return NextResponse.json({ match });
}
