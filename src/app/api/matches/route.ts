import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { createMatch, linkFixtureToMatch, listMatches } from '@/lib/server/store';
import { createMatchSchema } from '@/lib/validation/schemas';
import { requireAdmin } from '@/lib/auth/admin';

export async function GET() {
  const matches = await listMatches();
  return NextResponse.json({ matches });
}

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin.authorized) {
    return NextResponse.json({ error: admin.error }, { status: admin.status });
  }
  try {
    const body = await req.json();
    const parsed = createMatchSchema.parse(body);

    const mapTeamPlayers = (
      players: typeof parsed.teamA.players,
      side: 'A' | 'B'
    ) =>
      players.map((p, idx) => ({
        id: p.id || `mp-${side.toLowerCase()}-${crypto.randomUUID().slice(0, 6)}`,
        playerId: p.playerId,
        side,
        name: p.name,
        jerseyNumber: p.jerseyNumber ?? null,
        battingStyle: p.battingStyle,
        bowlingStyle: p.bowlingStyle,
        playingRole: p.playingRole,
        isPlayingXI: p.isPlayingXI,
        isSubstitute: p.isSubstitute,
        isCaptain: p.isCaptain,
        isWicketkeeper: p.isWicketkeeper,
        battingPosition: idx + 1,
      }));

    const { match, scoringToken } = await createMatch({
      name: parsed.name,
      formatLabel: parsed.formatLabel || parsed.config.formatLabel,
      category: parsed.category,
      description: parsed.description,
      ballType: parsed.config.ballType,
      venueName: parsed.venueName,
      tournamentId: parsed.tournamentId,
      scheduledAt: parsed.scheduledAt,
      tossWinnerSide: parsed.tossWinnerSide,
      tossDecision: parsed.tossDecision,
      config: parsed.config,
      teams: {
        A: {
          id: `mt-a-${crypto.randomUUID().slice(0, 6)}`,
          teamId: parsed.teamA.teamId,
          side: 'A',
          name: parsed.teamA.name,
          shortName: parsed.teamA.shortName,
          logoUrl: parsed.teamA.logoUrl,
          players: mapTeamPlayers(parsed.teamA.players, 'A'),
        },
        B: {
          id: `mt-b-${crypto.randomUUID().slice(0, 6)}`,
          teamId: parsed.teamB.teamId,
          side: 'B',
          name: parsed.teamB.name,
          shortName: parsed.teamB.shortName,
          logoUrl: parsed.teamB.logoUrl,
          players: mapTeamPlayers(parsed.teamB.players, 'B'),
        },
      },
    });

    if (typeof body.fixtureId === 'string' && body.fixtureId) {
      await linkFixtureToMatch(body.fixtureId, match.id).catch(() => {});
    }

    return NextResponse.json({ match, scoringToken }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Invalid match configuration' },
      { status: 400 }
    );
  }
}
