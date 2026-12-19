import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type {
  DeliveryEvent,
  DoubleTroubleNomination,
  MatchEventLog,
  MatchPreset,
  MatchRecord,
  Player,
  Team,
  Tournament,
  Venue,
} from '@/types/cricket';
import { DEFAULT_PRESETS } from '@/lib/presets/default-presets';
import { recomputeMatchState } from '@/lib/scoring-engine/engine';
import { validateDoubleTroubleNomination } from '@/lib/scoring-engine/double-trouble';
import {
  generatePublicMatchId,
  generateScoringToken,
  hashScoringToken,
  verifyScoringToken,
} from '@/lib/auth/scoring-token';
import { getSupabaseAdminClient } from '@/lib/supabase/server';

interface MatchAccessRecord {
  matchId: string;
  tokenHash: string;
  isRevoked: boolean;
  rotatedAt?: string;
}

interface ScoringSessionRecord {
  matchId: string;
  deviceId: string;
  deviceLabel?: string;
  lastHeartbeatAt: string;
  expiresAt: string;
}

interface LocalDB {
  presets: MatchPreset[];
  teams: Team[];
  players: Player[];
  venues: Venue[];
  tournaments: Tournament[];
  matches: MatchRecord[];
  matchAccess: Record<string, MatchAccessRecord>;
  scoringSessions: Record<string, ScoringSessionRecord>;
}

const DB_FILE = path.join(process.cwd(), '.next', 'cricpulse-dev-db.json');

function createSeedDB(): LocalDB {
  const players: Player[] = [
    { id: 'pl-1', name: 'Aarav Sharma', jerseyNumber: 18, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium', playingRole: 'Batter' },
    { id: 'pl-2', name: 'Rohan Verma', jerseyNumber: 45, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak', playingRole: 'All-rounder' },
    { id: 'pl-3', name: 'Vikram Nair', jerseyNumber: 7, battingStyle: 'Left-hand bat', bowlingStyle: 'Left-arm orthodox', playingRole: 'Wicketkeeper' },
    { id: 'pl-4', name: 'Karan Patel', jerseyNumber: 93, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast', playingRole: 'Bowler' },
    { id: 'pl-5', name: 'Siddharth Rao', jerseyNumber: 10, battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm medium', playingRole: 'Batter' },
    { id: 'pl-6', name: 'Devansh Kulkarni', jerseyNumber: 24, battingStyle: 'Right-hand bat', bowlingStyle: 'Legbreak', playingRole: 'Bowler' },
    { id: 'pl-7', name: 'Arjun Mehta', jerseyNumber: 33, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast', playingRole: 'All-rounder' },
    { id: 'pl-8', name: 'Kabir Joshi', jerseyNumber: 1, battingStyle: 'Right-hand bat', bowlingStyle: 'None', playingRole: 'Wicketkeeper' },
  ];

  const teams: Team[] = [
    {
      id: 'tm-1',
      name: 'Royal Strikers',
      shortName: 'RST',
      primaryColor: '#C4900A',
      players: players.slice(0, 4).map((p, i) => ({
        ...p,
        isCaptain: i === 0,
        isWicketkeeper: i === 2,
      })),
    },
    {
      id: 'tm-2',
      name: 'Metro Titans',
      shortName: 'MTN',
      primaryColor: '#25845C',
      players: players.slice(4, 8).map((p, i) => ({
        ...p,
        isCaptain: i === 0,
        isWicketkeeper: i === 3,
      })),
    },
  ];

  const venues: Venue[] = [
    { id: 'vn-1', name: 'Arena Turf Ground', city: 'Mumbai', country: 'India', surfaceType: 'AstroTurf' },
    { id: 'vn-2', name: 'Central Stadium', city: 'Bengaluru', country: 'India', surfaceType: 'Natural Turf' },
  ];

  const tournaments: Tournament[] = [
    {
      id: 'tr-1',
      name: 'City Premier Turf Cup 2026',
      format: 'league',
      venueName: 'Arena Turf Ground',
      status: 'ongoing',
      teamIds: ['tm-1', 'tm-2'],
      pointsForWin: 2,
      pointsForTie: 1,
      pointsForNoResult: 1,
    },
  ];

  return {
    presets: [...DEFAULT_PRESETS],
    teams,
    players,
    venues,
    tournaments,
    matches: [],
    matchAccess: {},
    scoringSessions: {},
  };
}

function readLocalDB(): LocalDB {
  try {
    if (!fs.existsSync(DB_FILE)) {
      const seed = createSeedDB();
      fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
      fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2));
      return seed;
    }
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    return JSON.parse(raw) as LocalDB;
  } catch {
    return createSeedDB();
  }
}

function writeLocalDB(db: LocalDB): void {
  fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

// ============================================================================
// PRESETS
// ============================================================================

export async function listPresets(): Promise<MatchPreset[]> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { data, error } = await sb
      .from('match_presets')
      .select('*')
      .order('is_default', { ascending: false })
      .order('created_at', { ascending: true });
    if (!error && data && data.length > 0) {
      return data.map((row) => ({
        id: row.id,
        name: row.name,
        category: row.category,
        description: row.description ?? '',
        isDefault: row.is_default,
        config: row.config,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }));
    }
  }
  return readLocalDB().presets;
}

export async function createPreset(input: Omit<MatchPreset, 'id' | 'isDefault'>): Promise<MatchPreset> {
  const preset: MatchPreset = {
    ...input,
    id: `preset-${crypto.randomUUID().slice(0, 8)}`,
    isDefault: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const sb = getSupabaseAdminClient();
  if (sb) {
    const { data, error } = await sb
      .from('match_presets')
      .insert({
        name: preset.name,
        category: preset.category,
        description: preset.description,
        is_default: false,
        config: preset.config,
      })
      .select()
      .single();
    if (!error && data) {
      return { ...preset, id: data.id };
    }
  }

  const db = readLocalDB();
  db.presets.push(preset);
  writeLocalDB(db);
  return preset;
}

export async function updatePreset(id: string, patch: Partial<MatchPreset>): Promise<MatchPreset | null> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { data } = await sb
      .from('match_presets')
      .update({
        ...(patch.name ? { name: patch.name } : {}),
        ...(patch.category ? { category: patch.category } : {}),
        ...(patch.description !== undefined ? { description: patch.description } : {}),
        ...(patch.config ? { config: patch.config } : {}),
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();
    if (data) {
      return {
        id: data.id,
        name: data.name,
        category: data.category,
        description: data.description ?? '',
        isDefault: data.is_default,
        config: data.config,
      };
    }
  }

  const db = readLocalDB();
  const idx = db.presets.findIndex((p) => p.id === id);
  if (idx === -1) return null;
  db.presets[idx] = { ...db.presets[idx], ...patch, updatedAt: new Date().toISOString() };
  writeLocalDB(db);
  return db.presets[idx];
}

export async function deletePreset(id: string): Promise<boolean> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { error } = await sb.from('match_presets').delete().eq('id', id).eq('is_default', false);
    if (!error) return true;
  }

  const db = readLocalDB();
  const target = db.presets.find((p) => p.id === id);
  if (!target || target.isDefault) return false;
  db.presets = db.presets.filter((p) => p.id !== id);
  writeLocalDB(db);
  return true;
}

// ============================================================================
// TEAMS, PLAYERS, VENUES, TOURNAMENTS
// ============================================================================

export async function listTeams(): Promise<Team[]> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { data } = await sb.from('teams').select('*').order('created_at', { ascending: false });
    if (data) {
      return data.map((t) => ({
        id: t.id,
        name: t.name,
        shortName: t.short_name ?? t.name.slice(0, 3).toUpperCase(),
        logoUrl: t.logo_url ?? undefined,
        primaryColor: t.primary_color ?? '#C4900A',
        players: [],
      }));
    }
  }
  return readLocalDB().teams;
}

export async function createTeam(input: Omit<Team, 'id'>): Promise<Team> {
  const team: Team = { ...input, id: `tm-${crypto.randomUUID().slice(0, 8)}` };
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { data } = await sb
      .from('teams')
      .insert({
        name: team.name,
        short_name: team.shortName,
        logo_url: team.logoUrl,
        primary_color: team.primaryColor,
      })
      .select()
      .single();
    if (data) return { ...team, id: data.id };
  }
  const db = readLocalDB();
  db.teams.unshift(team);
  writeLocalDB(db);
  return team;
}

export async function listPlayers(): Promise<Player[]> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { data } = await sb.from('players').select('*').order('name');
    if (data) {
      return data.map((p) => ({
        id: p.id,
        name: p.name,
        photoUrl: p.photo_url ?? undefined,
        jerseyNumber: p.jersey_number,
        battingStyle: p.batting_style,
        bowlingStyle: p.bowling_style,
        playingRole: p.playing_role,
      }));
    }
  }
  return readLocalDB().players;
}

export async function createPlayer(input: Omit<Player, 'id'>): Promise<Player> {
  const player: Player = { ...input, id: `pl-${crypto.randomUUID().slice(0, 8)}` };
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { data } = await sb
      .from('players')
      .insert({
        name: player.name,
        photo_url: player.photoUrl,
        jersey_number: player.jerseyNumber,
        batting_style: player.battingStyle,
        bowling_style: player.bowlingStyle,
        playing_role: player.playingRole,
      })
      .select()
      .single();
    if (data) return { ...player, id: data.id };
  }
  const db = readLocalDB();
  db.players.unshift(player);
  writeLocalDB(db);
  return player;
}

export async function listVenues(): Promise<Venue[]> {
  return readLocalDB().venues;
}

export async function createVenue(input: Omit<Venue, 'id'>): Promise<Venue> {
  const venue: Venue = { ...input, id: `vn-${crypto.randomUUID().slice(0, 8)}` };
  const db = readLocalDB();
  db.venues.unshift(venue);
  writeLocalDB(db);
  return venue;
}

export async function listTournaments(): Promise<Tournament[]> {
  return readLocalDB().tournaments;
}

export async function createTournament(input: Omit<Tournament, 'id'>): Promise<Tournament> {
  const t: Tournament = { ...input, id: `tr-${crypto.randomUUID().slice(0, 8)}` };
  const db = readLocalDB();
  db.tournaments.unshift(t);
  writeLocalDB(db);
  return t;
}

// ============================================================================
// MATCHES & SCORING
// ============================================================================

export async function listMatches(): Promise<MatchRecord[]> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { data } = await sb
      .from('matches')
      .select('*, match_configurations(config), match_snapshots(state)')
      .order('created_at', { ascending: false });
    if (data && data.length > 0) {
      // Also merge local cache for rich team/delivery details if needed
      const local = readLocalDB().matches;
      const localMap = new Map(local.map((m) => [m.id, m]));
      return data.map((row) => localMap.get(row.id) ?? ({
        id: row.id,
        publicId: row.public_id,
        name: row.name,
        formatLabel: row.format_label ?? undefined,
        category: row.category,
        ballType: row.ball_type,
        venueName: row.venue_name ?? undefined,
        status: row.status,
        currentInnings: row.current_innings,
        resultSummary: row.result_summary ?? undefined,
        config: row.match_configurations?.config ?? DEFAULT_PRESETS[0].config,
        teams: {
          A: { id: 'a', side: 'A', name: 'Team A', shortName: 'TMA', players: [] },
          B: { id: 'b', side: 'B', name: 'Team B', shortName: 'TMB', players: [] },
        },
        deliveries: [],
        events: [],
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      } as MatchRecord));
    }
  }
  return readLocalDB().matches.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getMatchByIdOrPublicId(idOrPublicId: string): Promise<MatchRecord | null> {
  const db = readLocalDB();
  const found = db.matches.find(
    (m) => m.id === idOrPublicId || m.publicId === idOrPublicId
  );
  if (found) return found;

  const sb = getSupabaseAdminClient();
  if (sb) {
    const { data: matchRow } = await sb
      .from('matches')
      .select('*')
      .or(`id.eq.${idOrPublicId},public_id.eq.${idOrPublicId}`)
      .maybeSingle();
    if (!matchRow) return null;

    const [{ data: cfg }, { data: teams }, { data: players }, { data: deliveries }, { data: events }] =
      await Promise.all([
        sb.from('match_configurations').select('config').eq('match_id', matchRow.id).single(),
        sb.from('match_teams').select('*').eq('match_id', matchRow.id),
        sb.from('match_players').select('*').eq('match_id', matchRow.id),
        sb.from('deliveries').select('*, wickets(*)').eq('match_id', matchRow.id).order('sequence_no'),
        sb.from('match_events').select('*').eq('match_id', matchRow.id).order('created_at', { ascending: false }),
      ]);

    const teamA = teams?.find((t) => t.side === 'A');
    const teamB = teams?.find((t) => t.side === 'B');
    const mapPlayers = (teamId?: string, side: 'A' | 'B' = 'A') =>
      (players ?? [])
        .filter((p) => p.match_team_id === teamId)
        .map((p) => ({
          id: p.id,
          playerId: p.player_id ?? undefined,
          side,
          name: p.name,
          jerseyNumber: p.jersey_number,
          battingStyle: p.batting_style,
          bowlingStyle: p.bowling_style,
          playingRole: p.playing_role,
          isPlayingXI: p.is_playing_xi,
          isSubstitute: p.is_substitute,
          isCaptain: p.is_captain,
          isWicketkeeper: p.is_wicketkeeper,
        }));

    return {
      id: matchRow.id,
      publicId: matchRow.public_id,
      name: matchRow.name,
      formatLabel: matchRow.format_label ?? undefined,
      category: matchRow.category,
      description: matchRow.description ?? undefined,
      ballType: matchRow.ball_type,
      venueName: matchRow.venue_name ?? undefined,
      tournamentId: matchRow.tournament_id ?? undefined,
      scheduledAt: matchRow.scheduled_at ?? undefined,
      status: matchRow.status,
      tossWinnerSide: matchRow.toss_winner_team_id ? 'A' : 'A',
      tossDecision: (matchRow.toss_decision as 'bat' | 'bowl') ?? 'bat',
      currentInnings: matchRow.current_innings,
      resultSummary: matchRow.result_summary ?? undefined,
      config: cfg?.config ?? DEFAULT_PRESETS[0].config,
      teams: {
        A: {
          id: teamA?.id ?? 'a',
          side: 'A',
          name: teamA?.name ?? 'Team A',
          shortName: teamA?.short_name ?? 'TMA',
          players: mapPlayers(teamA?.id, 'A'),
        },
        B: {
          id: teamB?.id ?? 'b',
          side: 'B',
          name: teamB?.name ?? 'Team B',
          shortName: teamB?.short_name ?? 'TMB',
          players: mapPlayers(teamB?.id, 'B'),
        },
      },
      deliveries: (deliveries ?? []).map((d) => ({
        id: d.id,
        idempotencyKey: d.idempotency_key,
        matchId: d.match_id,
        inningsNumber: d.innings_number,
        sequenceNo: d.sequence_no,
        strikerId: d.striker_id,
        nonStrikerId: d.non_striker_id,
        bowlerId: d.bowler_id,
        runsOffBat: d.runs_off_bat,
        extraType: d.extra_type,
        extraRuns: d.extra_runs,
        isBoundaryFour: d.is_boundary_four,
        isBoundarySix: d.is_boundary_six,
        isDeadBall: d.is_dead_ball,
        groundRuleEvent: d.ground_rule_event,
        commentary: d.commentary ?? undefined,
        isVoided: d.is_voided,
        correctionReason: d.correction_reason ?? undefined,
        clientTimestamp: d.client_timestamp ?? d.created_at,
        wicket: d.wickets?.[0]
          ? {
              dismissalType: d.wickets[0].dismissal_type,
              dismissedPlayerId: d.wickets[0].dismissed_player_id,
              bowlerId: d.wickets[0].bowler_id ?? undefined,
              fielderId: d.wickets[0].fielder_id ?? undefined,
              additionalRuns: d.wickets[0].additional_runs,
              isRetiredHurt: d.wickets[0].is_retired_hurt,
            }
          : null,
      })),
      events: (events ?? []).map((e) => ({
        id: e.id,
        matchId: e.match_id,
        inningsNumber: e.innings_number ?? undefined,
        eventType: e.event_type,
        title: e.title ?? undefined,
        description: e.description,
        createdAt: e.created_at,
      })),
      createdAt: matchRow.created_at,
      updatedAt: matchRow.updated_at,
    };
  }

  return null;
}

export async function createMatch(
  input: Omit<MatchRecord, 'id' | 'publicId' | 'deliveries' | 'events' | 'createdAt' | 'updatedAt' | 'status' | 'currentInnings'>
): Promise<{ match: MatchRecord; scoringToken: string }> {
  const matchId = crypto.randomUUID();
  const publicId = generatePublicMatchId();
  const scoringToken = generateScoringToken();
  const tokenHash = hashScoringToken(scoringToken);
  const now = new Date().toISOString();

  const match: MatchRecord = {
    ...input,
    id: matchId,
    publicId,
    status: 'scheduled',
    currentInnings: 1,
    deliveries: [],
    events: [
      {
        id: crypto.randomUUID(),
        matchId,
        eventType: 'status_change',
        title: 'Match Created',
        description: `${input.teams.A.name} vs ${input.teams.B.name} (${input.config.formatLabel || 'Custom'}) created.`,
        createdAt: now,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };

  const db = readLocalDB();
  db.matches.unshift(match);
  db.matchAccess[matchId] = { matchId, tokenHash, isRevoked: false };
  writeLocalDB(db);

  const sb = getSupabaseAdminClient();
  if (sb) {
    await sb.from('matches').insert({
      id: matchId,
      public_id: publicId,
      name: match.name,
      format_label: match.formatLabel,
      category: match.category,
      description: match.description,
      ball_type: match.ballType,
      venue_name: match.venueName,
      tournament_id: match.tournamentId ?? null,
      scheduled_at: match.scheduledAt ?? null,
      status: 'scheduled',
      toss_decision: match.tossDecision,
      current_innings: 1,
    });
    await sb.from('match_access').insert({ match_id: matchId, token_hash: tokenHash });
    await sb.from('match_configurations').insert({ match_id: matchId, config: match.config });
    const state = recomputeMatchState(match);
    await sb.from('match_snapshots').insert({ match_id: matchId, sequence_no: 0, state });
  }

  return { match, scoringToken };
}

export async function authorizeScorer(
  idOrPublicId: string,
  token: string | null,
  deviceId?: string
): Promise<{ authorized: boolean; match: MatchRecord | null; reason?: string }> {
  const match = await getMatchByIdOrPublicId(idOrPublicId);
  if (!match) return { authorized: false, match: null, reason: 'Match not found' };
  if (!token) return { authorized: false, match, reason: 'Missing scoring token' };

  const db = readLocalDB();
  let access = db.matchAccess[match.id];

  if (!access) {
    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data } = await sb
        .from('match_access')
        .select('*')
        .eq('match_id', match.id)
        .single();
      if (data) {
        access = {
          matchId: data.match_id,
          tokenHash: data.token_hash,
          isRevoked: data.is_revoked,
          rotatedAt: data.rotated_at ?? undefined,
        };
      }
    }
  }

  if (!access || access.isRevoked) {
    return { authorized: false, match, reason: 'Scoring token has been revoked' };
  }

  if (!verifyScoringToken(token, access.tokenHash)) {
    return { authorized: false, match, reason: 'Invalid scoring token' };
  }

  // Check active scoring session lock if deviceId provided
  if (deviceId) {
    const session = db.scoringSessions[match.id];
    const now = Date.now();
    if (
      session &&
      session.deviceId !== deviceId &&
      new Date(session.expiresAt).getTime() > now
    ) {
      return {
        authorized: false,
        match,
        reason: 'Another device currently holds the active scoring session. Transfer session to take over.',
      };
    }
    db.scoringSessions[match.id] = {
      matchId: match.id,
      deviceId,
      lastHeartbeatAt: new Date(now).toISOString(),
      expiresAt: new Date(now + 5 * 60 * 1000).toISOString(),
    };
    writeLocalDB(db);
  }

  return { authorized: true, match };
}

export async function rotateOrRevokeToken(
  idOrPublicId: string,
  currentToken: string,
  mode: 'rotate' | 'revoke' | 'transfer_session',
  deviceId?: string
): Promise<{ ok: boolean; newToken?: string; error?: string }> {
  const auth = await authorizeScorer(idOrPublicId, currentToken);
  if (!auth.authorized || !auth.match) {
    return { ok: false, error: auth.reason ?? 'Unauthorized' };
  }

  const db = readLocalDB();
  const matchId = auth.match.id;

  if (mode === 'transfer_session' && deviceId) {
    const now = Date.now();
    db.scoringSessions[matchId] = {
      matchId,
      deviceId,
      lastHeartbeatAt: new Date(now).toISOString(),
      expiresAt: new Date(now + 5 * 60 * 1000).toISOString(),
    };
    writeLocalDB(db);
    return { ok: true };
  }

  if (mode === 'revoke') {
    if (db.matchAccess[matchId]) {
      db.matchAccess[matchId].isRevoked = true;
      writeLocalDB(db);
    }
    const sb = getSupabaseAdminClient();
    if (sb) {
      await sb.from('match_access').update({ is_revoked: true }).eq('match_id', matchId);
    }
    return { ok: true };
  }

  const newToken = generateScoringToken();
  const newHash = hashScoringToken(newToken);
  const now = new Date().toISOString();
  db.matchAccess[matchId] = { matchId, tokenHash: newHash, isRevoked: false, rotatedAt: now };
  writeLocalDB(db);

  const sb = getSupabaseAdminClient();
  if (sb) {
    await sb
      .from('match_access')
      .update({ token_hash: newHash, is_revoked: false, rotated_at: now })
      .eq('match_id', matchId);
  }
  return { ok: true, newToken };
}

export async function applyDeliveryAction(
  matchId: string,
  action: 'record_delivery' | 'void_delivery' | 'edit_delivery' | 'nominate_double_trouble',
  idempotencyKey: string,
  payload: unknown
): Promise<{ status: number; match?: MatchRecord; error?: string }> {
  const db = readLocalDB();
  const idx = db.matches.findIndex((m) => m.id === matchId || m.publicId === matchId);
  if (idx === -1) return { status: 404, error: 'Match not found' };

  const match = db.matches[idx];

  if (action === 'record_delivery') {
    const delivery = payload as DeliveryEvent;
    const duplicate = match.deliveries.find(
      (d) => d.idempotencyKey === idempotencyKey || d.id === delivery.id
    );
    if (duplicate) {
      return { status: 409, match, error: 'Duplicate idempotencyKey' };
    }
    match.deliveries.push({ ...delivery, matchId: match.id, idempotencyKey });
  } else if (action === 'void_delivery') {
    const { deliveryId, reason } = payload as { deliveryId: string; reason?: string };
    const target = match.deliveries.find((d) => d.id === deliveryId);
    if (!target) return { status: 404, error: 'Delivery not found' };
    target.isVoided = true;
    target.correctionReason = reason ?? 'Undone by scorer';
    const eventLog: MatchEventLog = {
      id: crypto.randomUUID(),
      matchId: match.id,
      inningsNumber: target.inningsNumber,
      eventType: 'correction',
      title: 'Delivery Undone',
      description: `Delivery #${target.sequenceNo} voided (${target.correctionReason}).`,
      createdAt: new Date().toISOString(),
    };
    match.events.unshift(eventLog);
  } else if (action === 'edit_delivery') {
    const { deliveryId, updated, reason } = payload as {
      deliveryId: string;
      updated: Partial<DeliveryEvent>;
      reason?: string;
    };
    const targetIdx = match.deliveries.findIndex((d) => d.id === deliveryId);
    if (targetIdx === -1) return { status: 404, error: 'Delivery not found' };
    match.deliveries[targetIdx] = {
      ...match.deliveries[targetIdx],
      ...updated,
      correctionReason: reason ?? 'Edited by scorer',
    };
    match.events.unshift({
      id: crypto.randomUUID(),
      matchId: match.id,
      inningsNumber: match.deliveries[targetIdx].inningsNumber,
      eventType: 'correction',
      title: 'Delivery Corrected',
      description: `Delivery #${match.deliveries[targetIdx].sequenceNo} updated (${reason ?? 'Correction'}).`,
      createdAt: new Date().toISOString(),
    });
  } else if (action === 'nominate_double_trouble') {
    const nom = payload as DoubleTroubleNomination;
    const existing = match.doubleTroubleNominations ?? [];
    if (existing.some((n) => n.idempotencyKey === idempotencyKey || n.id === nom.id)) {
      return { status: 409, match, error: 'Duplicate nomination idempotencyKey' };
    }
    const currentState = recomputeMatchState(match);
    const innLegalBalls = currentState.innings[nom.inningsNumber]?.legalBalls ?? 0;
    const check = validateDoubleTroubleNomination(
      {
        inningsNumber: nom.inningsNumber,
        overNumber: nom.overNumber,
        selectedBowlerId: nom.selectedBowlerId,
      },
      existing,
      match.config,
      innLegalBalls
    );
    if (!check.valid) {
      return { status: 400, error: check.reason ?? 'Invalid Double Trouble nomination' };
    }
    match.doubleTroubleNominations = [
      ...existing,
      {
        ...nom,
        matchId: match.id,
        idempotencyKey,
        configSnapshot: match.config.doubleTrouble ?? nom.configSnapshot,
      },
    ];
    match.events.unshift({
      id: crypto.randomUUID(),
      matchId: match.id,
      inningsNumber: nom.inningsNumber,
      eventType: 'status_change',
      title: 'Double Trouble Over Nominated',
      description: `Over ${nom.overNumber} nominated as Double Trouble Over (Target: ${
        (match.config.doubleTrouble ?? nom.configSnapshot).targetRuns
      } runs).`,
      createdAt: new Date().toISOString(),
    });
  }

  const computed = recomputeMatchState(match);
  match.status = computed.status;
  match.currentInnings = computed.currentInningsNumber;
  match.resultSummary = computed.resultSummary ?? undefined;
  match.winnerSide = computed.winnerSide ?? undefined;
  match.updatedAt = new Date().toISOString();

  db.matches[idx] = match;
  writeLocalDB(db);

  const sb = getSupabaseAdminClient();
  if (sb) {
    await sb
      .from('matches')
      .update({
        status: match.status,
        current_innings: match.currentInnings,
        result_summary: match.resultSummary ?? null,
        double_trouble_nominations: match.doubleTroubleNominations ?? [],
        updated_at: match.updatedAt,
      })
      .eq('id', match.id);
    await sb
      .from('match_snapshots')
      .upsert(
        {
          match_id: match.id,
          sequence_no: computed.lastSequenceNo,
          state: computed,
          updated_at: match.updatedAt,
        },
        { onConflict: 'match_id' }
      );
  }

  return { status: 200, match };
}

export async function addManualCommentary(
  matchId: string,
  description: string,
  inningsNumber?: number
): Promise<MatchRecord | null> {
  const db = readLocalDB();
  const idx = db.matches.findIndex((m) => m.id === matchId || m.publicId === matchId);
  if (idx === -1) return null;

  db.matches[idx].events.unshift({
    id: crypto.randomUUID(),
    matchId: db.matches[idx].id,
    inningsNumber,
    eventType: 'commentary',
    description,
    createdAt: new Date().toISOString(),
  });
  db.matches[idx].updatedAt = new Date().toISOString();
  writeLocalDB(db);
  return db.matches[idx];
}
