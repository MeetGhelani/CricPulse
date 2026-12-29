import { NextResponse } from 'next/server';
import { createPlayer, listPlayers } from '@/lib/server/store';
import { requireAdmin } from '@/lib/auth/admin';

export async function GET() {
  const players = await listPlayers();
  return NextResponse.json({ players });
}

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin.authorized) {
    return NextResponse.json({ error: admin.error }, { status: admin.status });
  }
  try {
    const body = await req.json();
    if (!body.name) {
      return NextResponse.json({ error: 'Player name is required' }, { status: 400 });
    }
    const player = await createPlayer({
      name: String(body.name).trim(),
      photoUrl: body.photoUrl,
      jerseyNumber: body.jerseyNumber !== undefined ? Number(body.jerseyNumber) : null,
      battingStyle: body.battingStyle || 'Right-hand bat',
      bowlingStyle: body.bowlingStyle || 'Right-arm medium',
      playingRole: body.playingRole || 'All-rounder',
    });
    return NextResponse.json({ player }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Invalid player payload' },
      { status: 400 }
    );
  }
}
