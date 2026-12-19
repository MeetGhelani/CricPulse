import { NextResponse } from 'next/server';
import { createTournament, listTournaments } from '@/lib/server/store';

export async function GET() {
  const tournaments = await listTournaments();
  return NextResponse.json({ tournaments });
}

export async function POST(req: Request) {
  const body = await req.json();
  if (!body.name) {
    return NextResponse.json({ error: 'Tournament name is required' }, { status: 400 });
  }
  const tournament = await createTournament({
    name: String(body.name).trim(),
    format: body.format || 'league',
    startDate: body.startDate,
    endDate: body.endDate,
    venueName: body.venueName,
    status: body.status || 'upcoming',
    teamIds: Array.isArray(body.teamIds) ? body.teamIds : [],
    pointsForWin: Number(body.pointsForWin ?? 2),
    pointsForTie: Number(body.pointsForTie ?? 1),
    pointsForNoResult: Number(body.pointsForNoResult ?? 1),
  });
  return NextResponse.json({ tournament }, { status: 201 });
}
