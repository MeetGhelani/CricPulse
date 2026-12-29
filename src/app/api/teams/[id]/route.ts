import { NextResponse } from 'next/server';
import {
  addPlayerToTeam,
  deleteTeam,
  removePlayerFromTeam,
  updateTeamPlayerRoles,
} from '@/lib/server/store';
import { requireAdmin } from '@/lib/auth/admin';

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
  const playerId = body?.playerId;
  if (typeof playerId !== 'string' || !playerId) {
    return NextResponse.json({ error: 'Missing playerId' }, { status: 400 });
  }

  if (action === 'add_player') {
    const ok = await addPlayerToTeam(id, playerId);
    if (!ok) return NextResponse.json({ error: 'Failed to add player to team' }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  if (action === 'remove_player') {
    const ok = await removePlayerFromTeam(id, playerId);
    if (!ok) return NextResponse.json({ error: 'Failed to remove player from team' }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  if (action === 'update_roles') {
    const ok = await updateTeamPlayerRoles(id, playerId, {
      isCaptain: typeof body.isCaptain === 'boolean' ? body.isCaptain : undefined,
      isWicketkeeper: typeof body.isWicketkeeper === 'boolean' ? body.isWicketkeeper : undefined,
    });
    if (!ok) return NextResponse.json({ error: 'Failed to update player roles' }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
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
  const ok = await deleteTeam(id);
  if (!ok) {
    return NextResponse.json({ error: 'Team not found or could not be deleted' }, { status: 404 });
  }
  return NextResponse.json({ deleted: true });
}
