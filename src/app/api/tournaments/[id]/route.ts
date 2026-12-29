import { NextResponse } from 'next/server';
import {
  addTeamToTournament,
  createTournamentFixture,
  deleteTournament,
  deleteTournamentFixture,
  getTournamentDetail,
  removeTeamFromTournament,
} from '@/lib/server/store';
import { requireAdmin } from '@/lib/auth/admin';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const detail = await getTournamentDetail(id);
  if (!detail) {
    return NextResponse.json({ error: 'Tournament not found' }, { status: 404 });
  }
  return NextResponse.json(detail);
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin.authorized) {
    return NextResponse.json({ error: admin.error }, { status: admin.status });
  }
  const { id } = await params;
  const body = await req.json().catch(() => null);
  const action = body?.action;

  if (action === 'add_team' && typeof body.teamId === 'string') {
    const ok = await addTeamToTournament(id, body.teamId);
    if (!ok) return NextResponse.json({ error: 'Failed to add team' }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  if (action === 'remove_team' && typeof body.teamId === 'string') {
    const ok = await removeTeamFromTournament(id, body.teamId);
    if (!ok) return NextResponse.json({ error: 'Failed to remove team' }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  if (
    action === 'create_fixture' &&
    typeof body.teamAId === 'string' &&
    typeof body.teamBId === 'string'
  ) {
    if (body.teamAId === body.teamBId) {
      return NextResponse.json({ error: 'Team A and Team B must be different' }, { status: 400 });
    }
    const fixture = await createTournamentFixture(id, {
      teamAId: body.teamAId,
      teamBId: body.teamBId,
      stage: body.stage,
      scheduledAt: body.scheduledAt,
    });
    if (!fixture) return NextResponse.json({ error: 'Failed to create fixture' }, { status: 400 });
    return NextResponse.json({ fixture }, { status: 201 });
  }

  if (action === 'delete_fixture' && typeof body.fixtureId === 'string') {
    const ok = await deleteTournamentFixture(id, body.fixtureId);
    if (!ok) return NextResponse.json({ error: 'Failed to delete fixture' }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Invalid tournament action' }, { status: 400 });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin.authorized) {
    return NextResponse.json({ error: admin.error }, { status: admin.status });
  }
  const { id } = await params;
  const ok = await deleteTournament(id);
  if (!ok) {
    return NextResponse.json(
      { error: 'Tournament not found or could not be deleted' },
      { status: 404 }
    );
  }
  return NextResponse.json({ deleted: true });
}
