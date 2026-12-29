import { NextResponse } from 'next/server';
import { createTeam, listTeams } from '@/lib/server/store';
import { requireAdmin } from '@/lib/auth/admin';

export async function GET() {
  const teams = await listTeams();
  return NextResponse.json({ teams });
}

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin.authorized) {
    return NextResponse.json({ error: admin.error }, { status: admin.status });
  }
  try {
    const body = await req.json();
    if (!body.name) {
      return NextResponse.json({ error: 'Team name is required' }, { status: 400 });
    }
    const team = await createTeam({
      name: String(body.name).trim(),
      shortName: String(body.shortName || body.name.slice(0, 3)).toUpperCase(),
      logoUrl: body.logoUrl,
      primaryColor: body.primaryColor || '#C4900A',
      players: Array.isArray(body.players) ? body.players : [],
    });
    return NextResponse.json({ team }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Invalid team payload' },
      { status: 400 }
    );
  }
}
