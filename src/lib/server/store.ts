import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import type {
  DeliveryEvent,
  DoubleTroubleNomination,
  MatchConfig,
  MatchEventLog,
  MatchPreset,
  MatchRecord,
  Player,
  Team,
  Tournament,
  TournamentFixture,
  TournamentStandingRow,
  Venue,
} from '@/types/cricket';
import { DEFAULT_PRESETS } from '@/lib/presets/default-presets';
import { isLegalDelivery, recomputeMatchState } from '@/lib/scoring-engine/engine';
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

const DB_FILE = path.join(os.tmpdir(), 'cricpulse-dev-db.json');
let memoryDB: LocalDB | null = null;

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
  if (memoryDB) return memoryDB;
  try {
    if (!fs.existsSync(DB_FILE)) {
      const seed = createSeedDB();
      memoryDB = seed;
      try {
        fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
        fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2));
      } catch {
        // Read-only filesystem fallback: keep in memory
      }
      return seed;
    }
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    memoryDB = JSON.parse(raw) as LocalDB;
    return memoryDB;
  } catch {
    memoryDB = createSeedDB();
    return memoryDB;
  }
}

function writeLocalDB(db: LocalDB): void {
  memoryDB = db;
  try {
    fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
  } catch {
    // Read-only filesystem fallback: already stored in memoryDB
  }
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
    const { data } = await sb
      .from('teams')
      .select('*, team_players(player_id, is_captain, is_wicketkeeper, players(*))')
      .order('created_at', { ascending: false });
    if (data) {
      return data.map((t) => {
        const joined = (t.team_players ?? []) as Array<{
          player_id: string;
          is_captain?: boolean | null;
          is_wicketkeeper?: boolean | null;
          players: {
            id: string;
            name: string;
            jersey_number?: number | null;
            batting_style?: string | null;
            bowling_style?: string | null;
            playing_role?: string | null;
          } | null;
        }>;
        const players = joined
          .filter((tp) => tp.players)
          .map((tp) => ({
            id: tp.players!.id,
            name: tp.players!.name,
            jerseyNumber: tp.players!.jersey_number ?? undefined,
            battingStyle: tp.players!.batting_style ?? undefined,
            bowlingStyle: tp.players!.bowling_style ?? undefined,
            playingRole: tp.players!.playing_role ?? undefined,
            isCaptain: Boolean(tp.is_captain),
            isWicketkeeper: Boolean(tp.is_wicketkeeper),
          }));
        return {
          id: t.id,
          name: t.name,
          shortName: t.short_name ?? t.name.slice(0, 3).toUpperCase(),
          logoUrl: t.logo_url ?? undefined,
          primaryColor: t.primary_color ?? '#C4900A',
          players,
        };
      });
    }
  }
  return readLocalDB().teams;
}

export async function addPlayerToTeam(teamId: string, playerId: string): Promise<boolean> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { error } = await sb
      .from('team_players')
      .upsert({ team_id: teamId, player_id: playerId }, { onConflict: 'team_id,player_id' });
    if (!error) return true;
    return false;
  }
  const db = readLocalDB();
  const team = db.teams.find((t) => t.id === teamId);
  const player = db.players.find((p) => p.id === playerId);
  if (!team || !player) return false;
  const list = team.players ?? [];
  if (!list.some((p) => p.id === playerId)) {
    team.players = [...list, player];
    writeLocalDB(db);
  }
  return true;
}

export async function removePlayerFromTeam(teamId: string, playerId: string): Promise<boolean> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { error } = await sb
      .from('team_players')
      .delete()
      .eq('team_id', teamId)
      .eq('player_id', playerId);
    if (!error) return true;
    return false;
  }
  const db = readLocalDB();
  const team = db.teams.find((t) => t.id === teamId);
  if (!team) return false;
  team.players = (team.players ?? []).filter((p) => p.id !== playerId);
  writeLocalDB(db);
  return true;
}

export async function updateTeamPlayerRoles(
  teamId: string,
  playerId: string,
  roles: { isCaptain?: boolean; isWicketkeeper?: boolean }
): Promise<boolean> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    const patch: Record<string, boolean> = {};
    if (roles.isCaptain !== undefined) patch.is_captain = roles.isCaptain;
    if (roles.isWicketkeeper !== undefined) patch.is_wicketkeeper = roles.isWicketkeeper;
    const { error } = await sb
      .from('team_players')
      .update(patch)
      .eq('team_id', teamId)
      .eq('player_id', playerId);
    return !error;
  }
  const db = readLocalDB();
  const team = db.teams.find((t) => t.id === teamId);
  if (!team || !team.players) return false;
  const p = team.players.find((x) => x.id === playerId);
  if (!p) return false;
  if (roles.isCaptain !== undefined) p.isCaptain = roles.isCaptain;
  if (roles.isWicketkeeper !== undefined) p.isWicketkeeper = roles.isWicketkeeper;
  writeLocalDB(db);
  return true;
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

export async function deleteTeam(id: string): Promise<boolean> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { error } = await sb.from('teams').delete().eq('id', id);
    if (!error) return true;
  }
  const db = readLocalDB();
  const before = db.teams.length;
  db.teams = db.teams.filter((t) => t.id !== id);
  if (db.teams.length === before) return false;
  writeLocalDB(db);
  return true;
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

export async function deletePlayer(id: string): Promise<boolean> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { error } = await sb.from('players').delete().eq('id', id);
    if (!error) return true;
  }
  const db = readLocalDB();
  const before = db.players.length;
  db.players = db.players.filter((p) => p.id !== id);
  if (db.players.length === before) return false;
  writeLocalDB(db);
  return true;
}

export async function listVenues(): Promise<Venue[]> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { data, error } = await sb.from('venues').select('*').order('created_at', { ascending: false });
    if (!error && data) {
      return data.map((v) => ({
        id: v.id,
        name: v.name,
        city: v.city ?? undefined,
        country: v.country ?? undefined,
        surfaceType: v.surface_type ?? 'Turf',
        notes: v.notes ?? undefined,
      }));
    }
  }
  return readLocalDB().venues;
}

export async function createVenue(input: Omit<Venue, 'id'>): Promise<Venue> {
  const venue: Venue = { ...input, id: `vn-${crypto.randomUUID().slice(0, 8)}` };
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { data } = await sb
      .from('venues')
      .insert({
        name: venue.name,
        city: venue.city ?? null,
        country: venue.country ?? null,
        surface_type: venue.surfaceType ?? 'Turf',
        notes: venue.notes ?? null,
      })
      .select()
      .single();
    if (data) return { ...venue, id: data.id };
  }
  const db = readLocalDB();
  db.venues.unshift(venue);
  writeLocalDB(db);
  return venue;
}

export async function deleteVenue(id: string): Promise<boolean> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { error } = await sb.from('venues').delete().eq('id', id);
    if (!error) return true;
  }
  const db = readLocalDB();
  const before = db.venues.length;
  db.venues = db.venues.filter((v) => v.id !== id);
  if (db.venues.length === before) return false;
  writeLocalDB(db);
  return true;
}

export async function listTournaments(): Promise<Tournament[]> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { data, error } = await sb
      .from('tournaments')
      .select('*, tournament_teams(team_id)')
      .order('created_at', { ascending: false });
    if (!error && data) {
      return data.map((t) => {
        const tt = (t.tournament_teams ?? []) as Array<{ team_id: string }>;
        return {
          id: t.id,
          name: t.name,
          format: t.format,
          startDate: t.start_date ?? undefined,
          endDate: t.end_date ?? undefined,
          venueName: t.rules?.venueName ?? undefined,
          defaultPresetId: t.rules?.defaultPresetId ?? undefined,
          status: t.status,
          teamIds: tt.map((x) => x.team_id),
          pointsForWin: Number(t.rules?.pointsForWin ?? 2),
          pointsForTie: Number(t.rules?.pointsForTie ?? 1),
          pointsForNoResult: Number(t.rules?.pointsForNoResult ?? 1),
        };
      });
    }
  }
  return readLocalDB().tournaments;
}

export async function createTournament(input: Omit<Tournament, 'id'>): Promise<Tournament> {
  const t: Tournament = { ...input, id: `tr-${crypto.randomUUID().slice(0, 8)}` };
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { data } = await sb
      .from('tournaments')
      .insert({
        name: t.name,
        format: t.format,
        start_date: t.startDate ?? null,
        end_date: t.endDate ?? null,
        status: t.status,
        rules: {
          venueName: t.venueName ?? null,
          defaultPresetId: t.defaultPresetId ?? null,
          pointsForWin: t.pointsForWin,
          pointsForTie: t.pointsForTie,
          pointsForNoResult: t.pointsForNoResult,
        },
      })
      .select()
      .single();
    if (data) return { ...t, id: data.id };
  }
  const db = readLocalDB();
  db.tournaments.unshift(t);
  writeLocalDB(db);
  return t;
}

export async function deleteTournament(id: string): Promise<boolean> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { error } = await sb.from('tournaments').delete().eq('id', id);
    if (!error) return true;
  }
  const db = readLocalDB();
  const before = db.tournaments.length;
  db.tournaments = db.tournaments.filter((t) => t.id !== id);
  if (db.tournaments.length === before) return false;
  writeLocalDB(db);
  return true;
}

export async function getTournamentDetail(id: string): Promise<{
  tournament: Tournament;
  teams: Team[];
  fixtures: TournamentFixture[];
  matches: MatchRecord[];
  standings: TournamentStandingRow[];
} | null> {
  const [allTournaments, allTeams, allMatches] = await Promise.all([
    listTournaments(),
    listTeams(),
    listMatches(),
  ]);
  const tournament = allTournaments.find((t) => t.id === id);
  if (!tournament) return null;

  const teamIdSet = new Set(tournament.teamIds);
  const teams = allTeams.filter((t) => teamIdSet.has(t.id));
  const matches = allMatches.filter((m) => m.tournamentId === id);

  let fixtures: TournamentFixture[] = [];
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { data } = await sb
      .from('tournament_fixtures')
      .select('*')
      .eq('tournament_id', id)
      .order('round_number', { ascending: true });
    if (data) {
      fixtures = data.map((f) => ({
        id: f.id,
        tournamentId: f.tournament_id,
        matchId: f.match_id ?? undefined,
        stage: f.stage ?? 'league',
        roundNumber: f.round_number ?? 1,
        teamAId: f.team_a_id ?? '',
        teamBId: f.team_b_id ?? '',
        scheduledAt: f.scheduled_at ?? undefined,
        status: f.status ?? 'scheduled',
      }));
    }
  }

  // Compute standings & NRR strictly from completed matches belonging to this tournament
  const table = new Map<
    string,
    TournamentStandingRow & { runsFor: number; oversFor: number; runsAgainst: number; oversAgainst: number }
  >();
  for (const t of teams) {
    table.set(t.id, {
      teamId: t.id,
      teamName: t.name,
      shortName: t.shortName,
      played: 0,
      won: 0,
      lost: 0,
      tied: 0,
      points: 0,
      netRunRate: 0,
      runsFor: 0,
      oversFor: 0,
      runsAgainst: 0,
      oversAgainst: 0,
    });
  }

  for (const m of matches) {
    if (m.status !== 'completed') continue;
    const rowA = teams.find((t) => t.name === m.teams.A.name);
    const rowB = teams.find((t) => t.name === m.teams.B.name);
    const sA = rowA ? table.get(rowA.id) : undefined;
    const sB = rowB ? table.get(rowB.id) : undefined;
    if (sA) sA.played += 1;
    if (sB) sB.played += 1;

    const snap = m.snapshotState;
    if (snap) {
      const bpo = Math.max(1, m.config.ballsPerOver);
      for (const inn of Object.values(snap.innings)) {
        const oversUsed =
          inn.closureReason === 'all_out' && m.config.oversPerInnings
            ? m.config.oversPerInnings
            : inn.legalBalls / bpo;
        const batStat = inn.battingSide === 'A' ? sA : sB;
        const bowlStat = inn.battingSide === 'A' ? sB : sA;
        if (batStat) {
          batStat.runsFor += inn.totalRuns;
          batStat.oversFor += oversUsed;
        }
        if (bowlStat) {
          bowlStat.runsAgainst += inn.totalRuns;
          bowlStat.oversAgainst += oversUsed;
        }
      }
    }

    const winner = m.winnerSide ?? m.snapshotState?.winnerSide;
    if (winner === 'A') {
      if (sA) {
        sA.won += 1;
        sA.points += tournament.pointsForWin;
      }
      if (sB) sB.lost += 1;
    } else if (winner === 'B') {
      if (sB) {
        sB.won += 1;
        sB.points += tournament.pointsForWin;
      }
      if (sA) sA.lost += 1;
    } else {
      if (sA) {
        sA.tied += 1;
        sA.points += tournament.pointsForTie;
      }
      if (sB) {
        sB.tied += 1;
        sB.points += tournament.pointsForTie;
      }
    }
  }

  const standings: TournamentStandingRow[] = Array.from(table.values())
    .map((r) => {
      const forRate = r.oversFor > 0 ? r.runsFor / r.oversFor : 0;
      const againstRate = r.oversAgainst > 0 ? r.runsAgainst / r.oversAgainst : 0;
      const nrr = r.oversFor > 0 || r.oversAgainst > 0 ? Number((forRate - againstRate).toFixed(3)) : 0;
      return {
        teamId: r.teamId,
        teamName: r.teamName,
        shortName: r.shortName,
        played: r.played,
        won: r.won,
        lost: r.lost,
        tied: r.tied,
        points: r.points,
        netRunRate: nrr,
      };
    })
    .sort(
      (a, b) =>
        b.points - a.points ||
        b.netRunRate - a.netRunRate ||
        b.won - a.won ||
        a.teamName.localeCompare(b.teamName)
    );

  return { tournament, teams, fixtures, matches, standings };
}

export async function addTeamToTournament(
  tournamentId: string,
  teamId: string
): Promise<boolean> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { error } = await sb
      .from('tournament_teams')
      .upsert({ tournament_id: tournamentId, team_id: teamId }, { onConflict: 'tournament_id,team_id' });
    return !error;
  }
  const db = readLocalDB();
  const tr = db.tournaments.find((t) => t.id === tournamentId);
  if (!tr) return false;
  if (!tr.teamIds.includes(teamId)) {
    tr.teamIds = [...tr.teamIds, teamId];
    writeLocalDB(db);
  }
  return true;
}

export async function removeTeamFromTournament(
  tournamentId: string,
  teamId: string
): Promise<boolean> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { error } = await sb
      .from('tournament_teams')
      .delete()
      .eq('tournament_id', tournamentId)
      .eq('team_id', teamId);
    return !error;
  }
  const db = readLocalDB();
  const tr = db.tournaments.find((t) => t.id === tournamentId);
  if (!tr) return false;
  tr.teamIds = tr.teamIds.filter((id) => id !== teamId);
  writeLocalDB(db);
  return true;
}

export async function createTournamentFixture(
  tournamentId: string,
  input: {
    teamAId: string;
    teamBId: string;
    stage?: TournamentFixture['stage'];
    scheduledAt?: string;
  }
): Promise<TournamentFixture | null> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { data, error } = await sb
      .from('tournament_fixtures')
      .insert({
        tournament_id: tournamentId,
        team_a_id: input.teamAId,
        team_b_id: input.teamBId,
        stage: input.stage ?? 'league',
        scheduled_at: input.scheduledAt ?? null,
        status: 'scheduled',
      })
      .select()
      .single();
    if (!error && data) {
      return {
        id: data.id,
        tournamentId: data.tournament_id,
        matchId: data.match_id ?? undefined,
        stage: data.stage,
        roundNumber: data.round_number ?? 1,
        teamAId: data.team_a_id,
        teamBId: data.team_b_id,
        scheduledAt: data.scheduled_at ?? undefined,
        status: data.status,
      };
    }
  }
  return null;
}

export async function deleteTournamentFixture(
  tournamentId: string,
  fixtureId: string
): Promise<boolean> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { error } = await sb
      .from('tournament_fixtures')
      .delete()
      .eq('id', fixtureId)
      .eq('tournament_id', tournamentId);
    return !error;
  }
  return false;
}

export async function linkFixtureToMatch(fixtureId: string, matchId: string): Promise<void> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    await sb
      .from('tournament_fixtures')
      .update({ match_id: matchId, status: 'live' })
      .eq('id', fixtureId);
  }
}

// ============================================================================
// MATCHES & SCORING
// ============================================================================

export async function listMatches(): Promise<MatchRecord[]> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { data, error } = await sb
      .from('matches')
      .select('*, match_configurations(config), match_teams(*), match_snapshots(sequence_no, state)')
      .order('created_at', { ascending: false });
    if (!error && data) {
      return data.map((row) => {
        const teamsArr = (row.match_teams ?? []) as Array<{
          id: string;
          side: 'A' | 'B';
          name: string;
          short_name?: string;
          logo_url?: string;
        }>;
        const tA = teamsArr.find((t) => t.side === 'A');
        const tB = teamsArr.find((t) => t.side === 'B');
        const snapRaw = row.match_snapshots as
          | { sequence_no?: number; state?: MatchRecord['snapshotState'] }
          | Array<{ sequence_no: number; state: MatchRecord['snapshotState'] }>
          | null;
        const latestSnapshot = Array.isArray(snapRaw)
          ? [...snapRaw].sort((a, b) => b.sequence_no - a.sequence_no)[0]?.state
          : snapRaw?.state;
        const cfgRaw = row.match_configurations as
          | { config?: MatchConfig }
          | Array<{ config?: MatchConfig }>
          | null;
        const resolvedConfig =
          (Array.isArray(cfgRaw) ? cfgRaw[0]?.config : cfgRaw?.config) ?? DEFAULT_PRESETS[0].config;
        return {
          id: row.id,
          publicId: row.public_id,
          name: row.name,
          formatLabel: row.format_label ?? undefined,
          category: row.category,
          ballType: row.ball_type,
          venueName: row.venue_name ?? undefined,
          tournamentId: row.tournament_id ?? undefined,
          status: row.status,
          currentInnings: row.current_innings,
          resultSummary: row.result_summary ?? undefined,
          config: resolvedConfig,
          teams: {
            A: {
              id: tA?.id ?? 'a',
              side: 'A',
              name: tA?.name ?? 'Team A',
              shortName: tA?.short_name ?? 'TMA',
              logoUrl: tA?.logo_url ?? undefined,
              players: [],
            },
            B: {
              id: tB?.id ?? 'b',
              side: 'B',
              name: tB?.name ?? 'Team B',
              shortName: tB?.short_name ?? 'TMB',
              logoUrl: tB?.logo_url ?? undefined,
              players: [],
            },
          },
          deliveries: [],
          events: [],
          doubleTroubleNominations: row.double_trouble_nominations ?? [],
          snapshotState: latestSnapshot,
          createdAt: row.created_at,
          updatedAt: row.updated_at,
        } as MatchRecord;
      });
    }
  }
  return readLocalDB().matches.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getMatchByIdOrPublicId(idOrPublicId: string): Promise<MatchRecord | null> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      idOrPublicId
    );
    const { data: matchRow } = await sb
      .from('matches')
      .select('*, match_configurations(config), match_teams(*), match_players(*)')
      .eq(isUuid ? 'id' : 'public_id', idOrPublicId)
      .maybeSingle();
    if (!matchRow) return null;

    const [{ data: deliveries }, { data: events }] = await Promise.all([
      sb.from('deliveries').select('*, wickets(*)').eq('match_id', matchRow.id).order('sequence_no'),
      sb
        .from('match_events')
        .select('*')
        .eq('match_id', matchRow.id)
        .order('created_at', { ascending: false })
        .limit(150),
    ]);

    const cfgRaw = matchRow.match_configurations as
      | { config?: MatchConfig }
      | Array<{ config?: MatchConfig }>
      | null;
    const cfg = {
      config: Array.isArray(cfgRaw) ? cfgRaw[0]?.config : cfgRaw?.config,
    };
    const teams = (matchRow.match_teams ?? []) as Array<{
      id: string;
      side: 'A' | 'B';
      name: string;
      short_name?: string;
      logo_url?: string;
      primary_color?: string;
    }>;
    const players = (matchRow.match_players ?? []) as Array<{
      id: string;
      match_team_id: string;
      player_id?: string | null;
      name: string;
      jersey_number?: number;
      batting_style?: string;
      bowling_style?: string;
      playing_role?: string;
      is_playing_xi?: boolean;
      is_substitute?: boolean;
      is_captain?: boolean;
      is_wicketkeeper?: boolean;
    }>;

    const teamA = teams.find((t) => t.side === 'A');
    const teamB = teams.find((t) => t.side === 'B');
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
          isPlayingXI: p.is_playing_xi ?? true,
          isSubstitute: p.is_substitute ?? false,
          isCaptain: p.is_captain ?? false,
          isWicketkeeper: p.is_wicketkeeper ?? false,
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
      tossWinnerSide: matchRow.toss_winner_team_id === teamB?.id ? 'B' : 'A',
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
      doubleTroubleNominations: matchRow.double_trouble_nominations ?? [],
      createdAt: matchRow.created_at,
      updatedAt: matchRow.updated_at,
    };
  }

  const db = readLocalDB();
  return db.matches.find((m) => m.id === idOrPublicId || m.publicId === idOrPublicId) ?? null;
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

  const sb = getSupabaseAdminClient();
  if (sb) {
    const teamAId = crypto.randomUUID();
    const teamBId = crypto.randomUUID();
    const mapPlayerRow = (p: MatchRecord['teams']['A']['players'][number], teamRowId: string, idx: number) => ({
      id: crypto.randomUUID(),
      match_id: matchId,
      match_team_id: teamRowId,
      player_id: p.playerId ?? null,
      name: p.name,
      jersey_number: p.jerseyNumber ?? null,
      batting_style: p.battingStyle ?? null,
      bowling_style: p.bowlingStyle ?? null,
      playing_role: p.playingRole ?? null,
      is_playing_xi: p.isPlayingXI,
      is_substitute: p.isSubstitute,
      is_captain: p.isCaptain,
      is_wicketkeeper: p.isWicketkeeper,
      batting_position: idx + 1,
    });

    const playersARows = match.teams.A.players.map((p, i) => mapPlayerRow(p, teamAId, i));
    const playersBRows = match.teams.B.players.map((p, i) => mapPlayerRow(p, teamBId, i));

    // Align returned match IDs with DB UUIDs
    match.teams.A.id = teamAId;
    match.teams.B.id = teamBId;
    match.teams.A.players = match.teams.A.players.map((p, i) => ({ ...p, id: playersARows[i].id }));
    match.teams.B.players = match.teams.B.players.map((p, i) => ({ ...p, id: playersBRows[i].id }));

    const { error: matchErr } = await sb.from('matches').insert({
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
      toss_winner_team_id: match.tossWinnerSide === 'B' ? teamBId : teamAId,
      toss_decision: match.tossDecision,
      current_innings: 1,
    });
    if (matchErr) {
      throw new Error(matchErr.message);
    }

    await Promise.all([
      sb.from('match_access').insert({ match_id: matchId, token_hash: tokenHash }),
      sb.from('match_configurations').insert({ match_id: matchId, config: match.config }),
      sb.from('match_teams').insert([
        {
          id: teamAId,
          match_id: matchId,
          team_id: match.teams.A.teamId ?? null,
          side: 'A',
          name: match.teams.A.name,
          short_name: match.teams.A.shortName,
          logo_url: match.teams.A.logoUrl ?? null,
        },
        {
          id: teamBId,
          match_id: matchId,
          team_id: match.teams.B.teamId ?? null,
          side: 'B',
          name: match.teams.B.name,
          short_name: match.teams.B.shortName,
          logo_url: match.teams.B.logoUrl ?? null,
        },
      ]),
    ]);

    await sb.from('match_players').insert([...playersARows, ...playersBRows]);
    const state = recomputeMatchState(match);
    await Promise.all([
      sb.from('match_snapshots').insert({ match_id: matchId, sequence_no: 0, state }),
      sb.from('match_events').insert({
        match_id: matchId,
        event_type: 'status_change',
        title: 'Match Created',
        description: match.events[0].description,
      }),
    ]);
    return { match, scoringToken };
  }

  const db = readLocalDB();
  db.matches.unshift(match);
  db.matchAccess[matchId] = { matchId, tokenHash, isRevoked: false };
  writeLocalDB(db);

  return { match, scoringToken };
}

export async function deleteMatch(id: string): Promise<boolean> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { error } = await sb.from('matches').delete().eq('id', id);
    if (!error) return true;
  }
  const db = readLocalDB();
  const before = db.matches.length;
  db.matches = db.matches.filter((m) => m.id !== id);
  if (db.matches.length === before) return false;
  delete db.matchAccess[id];
  delete db.scoringSessions[id];
  writeLocalDB(db);
  return true;
}

export async function renameMatchPlayer(
  matchId: string,
  matchPlayerId: string,
  name: string
): Promise<boolean> {
  const trimmed = name.trim();
  if (!trimmed) return false;

  const sb = getSupabaseAdminClient();
  if (sb) {
    const { error } = await sb
      .from('match_players')
      .update({ name: trimmed })
      .eq('id', matchPlayerId)
      .eq('match_id', matchId);
    if (!error) return true;
  }

  const db = readLocalDB();
  const m = db.matches.find((x) => x.id === matchId);
  if (!m) return false;
  let updated = false;
  for (const side of ['A', 'B'] as const) {
    const p = m.teams[side].players.find((pl) => pl.id === matchPlayerId);
    if (p) {
      p.name = trimmed;
      updated = true;
    }
  }
  if (!updated) return false;
  m.updatedAt = new Date().toISOString();
  writeLocalDB(db);
  return true;
}

export async function updateMatchTvPrefs(
  matchId: string,
  prefs: NonNullable<MatchConfig['tvDisplayPrefs']>
): Promise<boolean> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { data: cfgRow } = await sb
      .from('match_configurations')
      .select('config')
      .eq('match_id', matchId)
      .single();
    if (cfgRow) {
      const nextConfig = { ...(cfgRow.config ?? {}), tvDisplayPrefs: prefs };
      const { error } = await sb
        .from('match_configurations')
        .update({ config: nextConfig })
        .eq('match_id', matchId);
      if (!error) return true;
    }
  }

  const db = readLocalDB();
  const m = db.matches.find((x) => x.id === matchId);
  if (!m) return false;
  m.config = { ...m.config, tvDisplayPrefs: prefs };
  m.updatedAt = new Date().toISOString();
  writeLocalDB(db);
  return true;
}

export async function updateMatchCustomTarget(
  matchId: string,
  inningsNumber: number,
  targetRuns: number | null
): Promise<boolean> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { data: cfgRow } = await sb
      .from('match_configurations')
      .select('config')
      .eq('match_id', matchId)
      .single();
    if (cfgRow) {
      const existingTargets = { ...(cfgRow.config?.customTargets ?? {}) };
      if (targetRuns === null || targetRuns <= 0) {
        delete existingTargets[inningsNumber];
      } else {
        existingTargets[inningsNumber] = targetRuns;
      }
      const nextConfig = { ...(cfgRow.config ?? {}), customTargets: existingTargets };
      const { error } = await sb
        .from('match_configurations')
        .update({ config: nextConfig })
        .eq('match_id', matchId);
      if (!error) {
        const updated = await getMatchByIdOrPublicId(matchId);
        if (updated) {
          const computed = recomputeMatchState(updated);
          await sb
            .from('matches')
            .update({
              status: computed.status,
              current_innings: computed.currentInningsNumber,
              result_summary: computed.resultSummary ?? null,
              updated_at: new Date().toISOString(),
            })
            .eq('id', matchId);
          await sb
            .from('match_snapshots')
            .upsert(
              {
                match_id: matchId,
                sequence_no: computed.lastSequenceNo,
                state: computed,
                updated_at: new Date().toISOString(),
              },
              { onConflict: 'match_id' }
            );
        }
        return true;
      }
    }
  }

  const db = readLocalDB();
  const m = db.matches.find((x) => x.id === matchId);
  if (!m) return false;
  const existingTargets = { ...(m.config.customTargets ?? {}) };
  if (targetRuns === null || targetRuns <= 0) {
    delete existingTargets[inningsNumber];
  } else {
    existingTargets[inningsNumber] = targetRuns;
  }
  m.config = { ...m.config, customTargets: existingTargets };
  m.updatedAt = new Date().toISOString();
  writeLocalDB(db);
  return true;
}

export async function authorizeScorer(
  idOrPublicId: string,
  token: string | null,
  deviceId?: string
): Promise<{ authorized: boolean; match: MatchRecord | null; reason?: string }> {
  const match = await getMatchByIdOrPublicId(idOrPublicId);
  if (!match) return { authorized: false, match: null, reason: 'Match not found' };
  if (!token) return { authorized: false, match, reason: 'Missing scoring token' };

  const sb = getSupabaseAdminClient();
  let access: MatchAccessRecord | undefined;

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
  } else {
    access = readLocalDB().matchAccess[match.id];
  }

  if (!access || access.isRevoked) {
    return { authorized: false, match, reason: 'Scoring token has been revoked' };
  }

  if (!verifyScoringToken(token, access.tokenHash)) {
    return { authorized: false, match, reason: 'Invalid scoring token' };
  }

  if (deviceId) {
    const now = Date.now();
    const expiresAt = new Date(now + 5 * 60 * 1000).toISOString();
    if (sb) {
      const { data: session } = await sb
        .from('scoring_sessions')
        .select('*')
        .eq('match_id', match.id)
        .maybeSingle();
      if (
        session &&
        session.device_id !== deviceId &&
        new Date(session.expires_at).getTime() > now
      ) {
        return {
          authorized: false,
          match,
          reason:
            'Another device currently holds the active scoring session. Transfer session to take over.',
        };
      }
      await sb.from('scoring_sessions').upsert(
        {
          match_id: match.id,
          device_id: deviceId,
          last_heartbeat_at: new Date(now).toISOString(),
          expires_at: expiresAt,
        },
        { onConflict: 'match_id' }
      );
    } else {
      const db = readLocalDB();
      const session = db.scoringSessions[match.id];
      if (
        session &&
        session.deviceId !== deviceId &&
        new Date(session.expiresAt).getTime() > now
      ) {
        return {
          authorized: false,
          match,
          reason:
            'Another device currently holds the active scoring session. Transfer session to take over.',
        };
      }
      db.scoringSessions[match.id] = {
        matchId: match.id,
        deviceId,
        lastHeartbeatAt: new Date(now).toISOString(),
        expiresAt,
      };
      writeLocalDB(db);
    }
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
  const sb = getSupabaseAdminClient();
  let match: MatchRecord | null = null;
  let localDb: LocalDB | null = null;
  let localIdx = -1;

  if (sb) {
    match = await getMatchByIdOrPublicId(matchId);
    if (!match) return { status: 404, error: 'Match not found' };
  } else {
    localDb = readLocalDB();
    localIdx = localDb.matches.findIndex((m) => m.id === matchId || m.publicId === matchId);
    if (localIdx === -1) return { status: 404, error: 'Match not found' };
    match = localDb.matches[localIdx];
  }

  let newDelivery: DeliveryEvent | null = null;
  let voidedDeliveryId: string | null = null;
  let voidReason: string | null = null;
  let editedDelivery: DeliveryEvent | null = null;
  let newEvent: MatchEventLog | null = null;

  if (action === 'record_delivery') {
    const delivery = payload as DeliveryEvent;
    const duplicate = match.deliveries.find(
      (d) => d.idempotencyKey === idempotencyKey || d.id === delivery.id
    );
    if (duplicate) {
      return { status: 409, match, error: 'Duplicate idempotencyKey' };
    }
    const preState = recomputeMatchState(match);
    if (
      preState.innings[delivery.inningsNumber]?.isCompleted ||
      preState.status === 'completed'
    ) {
      return {
        status: 400,
        match,
        error: 'Innings is already completed; undo last ball to modify.',
      };
    }
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const deliveryId = uuidRegex.test(delivery.id) ? delivery.id : crypto.randomUUID();
    newDelivery = { ...delivery, id: deliveryId, matchId: match.id, idempotencyKey };
    match.deliveries.push(newDelivery);
  } else if (action === 'void_delivery') {
    const { deliveryId, reason } = payload as { deliveryId: string; reason?: string };
    const target = match.deliveries.find((d) => d.id === deliveryId);
    if (!target) return { status: 404, error: 'Delivery not found' };
    target.isVoided = true;
    target.correctionReason = reason ?? 'Undone by scorer';
    voidedDeliveryId = target.id;
    voidReason = target.correctionReason;
    newEvent = {
      id: crypto.randomUUID(),
      matchId: match.id,
      inningsNumber: target.inningsNumber,
      eventType: 'correction',
      title: 'Delivery Undone',
      description: `Delivery #${target.sequenceNo} voided (${target.correctionReason}).`,
      createdAt: new Date().toISOString(),
    };
    match.events.unshift(newEvent);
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
    editedDelivery = match.deliveries[targetIdx];
    newEvent = {
      id: crypto.randomUUID(),
      matchId: match.id,
      inningsNumber: editedDelivery.inningsNumber,
      eventType: 'correction',
      title: 'Delivery Corrected',
      description: `Delivery #${editedDelivery.sequenceNo} updated (${reason ?? 'Correction'}).`,
      createdAt: new Date().toISOString(),
    };
    match.events.unshift(newEvent);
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
    newEvent = {
      id: crypto.randomUUID(),
      matchId: match.id,
      inningsNumber: nom.inningsNumber,
      eventType: 'status_change',
      title: 'Double Trouble Over Nominated',
      description: `Over ${nom.overNumber} nominated as Double Trouble Over (Target: ${
        (match.config.doubleTrouble ?? nom.configSnapshot).targetRuns
      } runs).`,
      createdAt: new Date().toISOString(),
    };
    match.events.unshift(newEvent);
  }

  const computed = recomputeMatchState(match);
  match.status = computed.status;
  match.currentInnings = computed.currentInningsNumber;
  match.resultSummary = computed.resultSummary ?? undefined;
  match.winnerSide = computed.winnerSide ?? undefined;
  match.updatedAt = new Date().toISOString();

  if (sb) {
    if (newDelivery) {
      const innLegalBefore = match.deliveries.filter(
        (d) =>
          d.inningsNumber === newDelivery!.inningsNumber &&
          !d.isVoided &&
          d.id !== newDelivery!.id &&
          isLegalDelivery(d, match!.config)
      ).length;
      const bpo = Math.max(1, match.config.ballsPerOver);
      const legal = isLegalDelivery(newDelivery, match.config);

      await sb.from('deliveries').insert({
        id: newDelivery.id,
        match_id: match.id,
        innings_number: newDelivery.inningsNumber,
        sequence_no: newDelivery.sequenceNo,
        idempotency_key: idempotencyKey,
        over_number: Math.floor(innLegalBefore / bpo) + 1,
        ball_in_over: (innLegalBefore % bpo) + 1,
        striker_id: newDelivery.strikerId,
        non_striker_id: newDelivery.nonStrikerId,
        bowler_id: newDelivery.bowlerId,
        runs_off_bat: newDelivery.runsOffBat,
        extra_type: newDelivery.extraType,
        extra_runs: newDelivery.extraRuns,
        is_legal_delivery: legal,
        is_boundary_four: Boolean(newDelivery.isBoundaryFour),
        is_boundary_six: Boolean(newDelivery.isBoundarySix),
        is_dead_ball: Boolean(newDelivery.isDeadBall),
        ground_rule_event: newDelivery.groundRuleEvent ?? null,
        commentary: newDelivery.commentary ?? null,
        client_timestamp: newDelivery.clientTimestamp,
      });

      if (newDelivery.wicket) {
        await sb.from('wickets').insert({
          match_id: match.id,
          delivery_id: newDelivery.id,
          innings_number: newDelivery.inningsNumber,
          dismissal_type: newDelivery.wicket.dismissalType,
          dismissed_player_id: newDelivery.wicket.dismissedPlayerId,
          bowler_id: newDelivery.wicket.bowlerId ?? newDelivery.bowlerId,
          fielder_id: newDelivery.wicket.fielderId ?? null,
          additional_runs: newDelivery.wicket.additionalRuns ?? 0,
          is_retired_hurt: Boolean(newDelivery.wicket.isRetiredHurt),
        });
      }
    }

    if (voidedDeliveryId) {
      await sb
        .from('deliveries')
        .update({ is_voided: true, correction_reason: voidReason })
        .eq('id', voidedDeliveryId);
    }

    if (editedDelivery) {
      await sb
        .from('deliveries')
        .update({
          runs_off_bat: editedDelivery.runsOffBat,
          extra_type: editedDelivery.extraType,
          extra_runs: editedDelivery.extraRuns,
          correction_reason: editedDelivery.correctionReason ?? null,
        })
        .eq('id', editedDelivery.id);
    }

    if (newEvent) {
      await sb.from('match_events').insert({
        id: newEvent.id,
        match_id: match.id,
        innings_number: newEvent.inningsNumber ?? null,
        event_type: newEvent.eventType,
        title: newEvent.title ?? null,
        description: newEvent.description,
      });
    }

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

    if (match.tournamentId) {
      await sb
        .from('tournament_fixtures')
        .update({ status: match.status === 'completed' ? 'completed' : 'live' })
        .eq('match_id', match.id);
    }
  } else if (localDb && localIdx !== -1) {
    localDb.matches[localIdx] = match;
    writeLocalDB(localDb);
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
