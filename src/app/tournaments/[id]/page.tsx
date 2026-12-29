'use client';

import React, { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Calendar,
  Check,
  Play,
  Plus,
  Search,
  Trash2,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  MatchRecord,
  Player,
  Team,
  Tournament,
  TournamentFixture,
  TournamentStandingRow,
} from '@/types/cricket';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { ResponsiveDialog } from '@/components/ui/ResponsiveDialog';
import { useAdminAuth } from '@/components/AdminAuthProvider';

interface TournamentDetailData {
  tournament: Tournament;
  teams: Team[];
  fixtures: TournamentFixture[];
  matches: MatchRecord[];
  standings: TournamentStandingRow[];
}

export default function TournamentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { isAdmin } = useAdminAuth();

  const [detail, setDetail] = useState<TournamentDetailData | null>(null);
  const [allTeams, setAllTeams] = useState<Team[]>([]);
  const [allPlayers, setAllPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'teams' | 'fixtures' | 'standings'>('teams');

  // Add Teams modal
  const [showAddTeams, setShowAddTeams] = useState(false);
  const [teamSearch, setTeamSearch] = useState('');
  const [newTeamName, setNewTeamName] = useState('');
  const [newTeamShort, setNewTeamShort] = useState('');
  const [togglingTeamIds, setTogglingTeamIds] = useState<Record<string, boolean>>({});

  // Player roster modal (checkboxes)
  const [rosterTeamId, setRosterTeamId] = useState<string | null>(null);
  const [playerSearch, setPlayerSearch] = useState('');
  const [newPlayerName, setNewPlayerName] = useState('');
  const [togglingPlayerIds, setTogglingPlayerIds] = useState<Record<string, boolean>>({});

  // Add Fixture form
  const [fixTeamA, setFixTeamA] = useState('');
  const [fixTeamB, setFixTeamB] = useState('');
  const [fixStage, setFixStage] = useState<TournamentFixture['stage']>('league');
  const [fixBusy, setFixBusy] = useState(false);

  const load = useCallback(async () => {
    const [dRes, tRes, pRes] = await Promise.all([
      fetch(`/api/tournaments/${encodeURIComponent(id)}`, { cache: 'no-store' }),
      fetch('/api/teams', { cache: 'no-store' }),
      fetch('/api/players', { cache: 'no-store' }),
    ]);
    if (dRes.ok) {
      const d = await dRes.json();
      setDetail(d);
    }
    if (tRes.ok) {
      const t = await tRes.json();
      setAllTeams(t.teams ?? []);
    }
    if (pRes.ok) {
      const p = await pRes.json();
      setAllPlayers(p.players ?? []);
    }
    setLoading(false);
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleToggleTournamentTeam = async (team: Team, isRegistered: boolean) => {
    setTogglingTeamIds((p) => ({ ...p, [team.id]: true }));
    try {
      await fetch(`/api/tournaments/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: isRegistered ? 'remove_team' : 'add_team',
          teamId: team.id,
        }),
      });
      await load();
    } finally {
      setTogglingTeamIds((p) => {
        const next = { ...p };
        delete next[team.id];
        return next;
      });
    }
  };

  const handleCreateAndAddTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTeamName.trim()) return;
    const res = await fetch('/api/teams', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: newTeamName.trim(),
        shortName: newTeamShort.trim() || newTeamName.trim().slice(0, 3).toUpperCase(),
        primaryColor: '#7C3AED',
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (data.team?.id) {
      await fetch(`/api/tournaments/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'add_team', teamId: data.team.id }),
      });
    }
    setNewTeamName('');
    setNewTeamShort('');
    await load();
  };

  const handleToggleRosterPlayer = async (team: Team, player: Player, isMember: boolean) => {
    setTogglingPlayerIds((p) => ({ ...p, [player.id]: true }));
    try {
      await fetch(`/api/teams/${encodeURIComponent(team.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: isMember ? 'remove_player' : 'add_player',
          playerId: player.id,
        }),
      });
      await load();
    } finally {
      setTogglingPlayerIds((p) => {
        const next = { ...p };
        delete next[player.id];
        return next;
      });
    }
  };

  const handleCreateAndAddPlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rosterTeamId || !newPlayerName.trim()) return;
    const pRes = await fetch('/api/players', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newPlayerName.trim(), playingRole: 'All-rounder' }),
    });
    const pData = await pRes.json().catch(() => ({}));
    if (pData.player?.id) {
      await fetch(`/api/teams/${encodeURIComponent(rosterTeamId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'add_player', playerId: pData.player.id }),
      });
    }
    setNewPlayerName('');
    await load();
  };

  const handleCreateFixture = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fixTeamA || !fixTeamB || fixTeamA === fixTeamB) return;
    setFixBusy(true);
    try {
      await fetch(`/api/tournaments/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_fixture',
          teamAId: fixTeamA,
          teamBId: fixTeamB,
          stage: fixStage,
        }),
      });
      setFixTeamA('');
      setFixTeamB('');
      await load();
    } finally {
      setFixBusy(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-sm text-[var(--cp-text-muted)]">Loading tournament...</div>;
  }

  if (!detail) {
    return (
      <div className="p-8 cp-card text-center space-y-2">
        <div className="font-bold text-[var(--cp-danger)]">Tournament not found</div>
        <Link href="/tournaments" className="text-sm text-[var(--cp-primary)] underline">
          Back to Tournaments
        </Link>
      </div>
    );
  }

  const { tournament, teams, fixtures, matches, standings } = detail;
  const registeredTeamIds = new Set(teams.map((t) => t.id));
  const teamMap = new Map(teams.map((t) => [t.id, t]));
  const matchMap = new Map(matches.map((m) => [m.id, m]));

  const rosterTeam = allTeams.find((t) => t.id === rosterTeamId) ?? teams.find((t) => t.id === rosterTeamId) ?? null;
  const rosterPlayerIds = new Set((rosterTeam?.players ?? []).map((p) => p.id));

  const filteredTeamsModal = allTeams.filter(
    (t) =>
      !teamSearch.trim() ||
      t.name.toLowerCase().includes(teamSearch.trim().toLowerCase()) ||
      t.shortName.toLowerCase().includes(teamSearch.trim().toLowerCase())
  );

  const filteredPlayersModal = allPlayers.filter(
    (p) =>
      !playerSearch.trim() ||
      p.name.toLowerCase().includes(playerSearch.trim().toLowerCase()) ||
      (p.playingRole ?? '').toLowerCase().includes(playerSearch.trim().toLowerCase()) ||
      String(p.jerseyNumber ?? '').includes(playerSearch.trim())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--cp-border)] pb-4">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/tournaments"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface)] shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <Trophy className="w-4 h-4 text-[var(--cp-primary)] shrink-0" />
              <h1 className="text-xl sm:text-2xl font-bold text-[var(--cp-text)] truncate">
                {tournament.name}
              </h1>
              <span className="text-[11px] uppercase font-semibold px-2 py-0.5 rounded bg-[var(--cp-surface-2)] text-[var(--cp-text-muted)]">
                {tournament.format.replace(/_/g, ' ')}
              </span>
            </div>
            <p className="text-xs text-[var(--cp-text-muted)] mt-0.5">
              {teams.length} teams • {fixtures.length} fixtures • {matches.length} matches
              {tournament.venueName ? ` • ${tournament.venueName}` : ''}
            </p>
          </div>
        </div>

        {isAdmin && (
          <Link
            href={`/matches/new?tournamentId=${encodeURIComponent(tournament.id)}`}
            className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[var(--cp-primary)] hover:bg-[var(--cp-primary-hover)] text-[var(--cp-primary-fg)] text-xs sm:text-sm font-semibold shrink-0"
          >
            <Play className="w-4 h-4" /> New Tournament Match
          </Link>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-[var(--cp-border)] pb-2 overflow-x-auto">
        {(
          [
            { id: 'teams', label: `1. Teams & Players (${teams.length})` },
            { id: 'fixtures', label: `2. Fixtures & Matches (${fixtures.length})` },
            { id: 'standings', label: '3. Standings' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`min-h-[40px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              tab === item.id
                ? 'bg-[var(--cp-primary)] text-[var(--cp-primary-fg)]'
                : 'bg-[var(--cp-surface)] border border-[var(--cp-border)] text-[var(--cp-text-muted)] hover:text-[var(--cp-text)]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* TAB 1: TEAMS & PLAYERS */}
      {tab === 'teams' && (
        <div className="space-y-4">
          {isAdmin && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs sm:text-sm text-[var(--cp-text-muted)]">
                Add teams to this tournament, then tick players for each team&apos;s squad.
              </p>
              <Button type="button" onClick={() => setShowAddTeams(true)}>
                <Plus className="w-4 h-4" /> Select / Add Teams
              </Button>
            </div>
          )}

          {teams.length === 0 ? (
            <div className="cp-card p-8 text-center space-y-3">
              <p className="font-semibold text-[var(--cp-text)]">No teams registered yet</p>
              <p className="text-xs text-[var(--cp-text-muted)]">
                Add teams to start creating fixtures and tournament matches.
              </p>
              {isAdmin && (
                <Button type="button" onClick={() => setShowAddTeams(true)}>
                  <Plus className="w-4 h-4" /> Add Teams
                </Button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {teams.map((t) => (
                <div key={t.id} className="cp-card p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-9 h-9 rounded-lg flex items-center justify-center text-white font-bold text-xs shrink-0"
                        style={{ backgroundColor: t.primaryColor || 'var(--cp-primary)' }}
                      >
                        {t.shortName}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-[var(--cp-text)] truncate">
                          {t.name}
                        </div>
                        <div className="text-xs text-[var(--cp-text-muted)] flex items-center gap-1">
                          <Users className="w-3 h-3" /> {t.players?.length ?? 0} players
                        </div>
                      </div>
                    </div>
                    {isAdmin && (
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setRosterTeamId(t.id);
                            setPlayerSearch('');
                            setNewPlayerName('');
                          }}
                        >
                          <UserPlus className="w-3.5 h-3.5" /> Players
                        </Button>
                        <button
                          type="button"
                          aria-label={`Remove ${t.name} from tournament`}
                          onClick={() => handleToggleTournamentTeam(t, true)}
                          className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[var(--cp-text-muted)] hover:text-[var(--cp-danger)] hover:bg-[var(--cp-danger)]/10 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                  {(t.players?.length ?? 0) > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[var(--cp-border)]">
                      {(t.players ?? []).slice(0, 8).map((p) => (
                        <span
                          key={p.id}
                          className="px-2 py-0.5 rounded bg-[var(--cp-surface-2)] text-[11px] font-medium"
                        >
                          {p.name}
                        </span>
                      ))}
                      {(t.players?.length ?? 0) > 8 && (
                        <span className="px-2 py-0.5 rounded bg-[var(--cp-surface-2)] text-[11px] text-[var(--cp-text-muted)]">
                          +{(t.players?.length ?? 0) - 8} more
                        </span>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: FIXTURES & MATCHES */}
      {tab === 'fixtures' && (
        <div className="space-y-4">
          {isAdmin && (
            <form
              onSubmit={handleCreateFixture}
              className="cp-card p-4 flex flex-wrap gap-3 items-end"
            >
              <div className="flex-1 min-w-[160px] space-y-1 text-sm">
                <span className="text-xs font-semibold text-[var(--cp-text-muted)] block">
                  Team A
                </span>
                <Select
                  ariaLabel="Fixture Team A"
                  value={fixTeamA}
                  onChange={setFixTeamA}
                  placeholder="Select Team A..."
                  options={teams.map((t) => ({ value: t.id, label: t.name }))}
                />
              </div>
              <div className="flex-1 min-w-[160px] space-y-1 text-sm">
                <span className="text-xs font-semibold text-[var(--cp-text-muted)] block">
                  Team B
                </span>
                <Select
                  ariaLabel="Fixture Team B"
                  value={fixTeamB}
                  onChange={setFixTeamB}
                  placeholder="Select Team B..."
                  options={teams
                    .filter((t) => t.id !== fixTeamA)
                    .map((t) => ({ value: t.id, label: t.name }))}
                />
              </div>
              <div className="w-40 space-y-1 text-sm">
                <span className="text-xs font-semibold text-[var(--cp-text-muted)] block">
                  Stage
                </span>
                <Select
                  ariaLabel="Fixture stage"
                  value={fixStage}
                  onChange={(v) => setFixStage(v as TournamentFixture['stage'])}
                  options={[
                    { value: 'league', label: 'League' },
                    { value: 'group', label: 'Group Stage' },
                    { value: 'semi_final', label: 'Semi Final' },
                    { value: 'final', label: 'Final' },
                  ]}
                />
              </div>
              <Button
                type="submit"
                disabled={fixBusy || !fixTeamA || !fixTeamB || fixTeamA === fixTeamB}
              >
                <Calendar className="w-4 h-4" /> Add Fixture
              </Button>
            </form>
          )}

          {fixtures.length === 0 ? (
            <div className="cp-card p-8 text-center text-sm text-[var(--cp-text-muted)]">
              No fixtures scheduled yet.
            </div>
          ) : (
            <div className="space-y-3">
              {fixtures.map((f) => {
                const tA = teamMap.get(f.teamAId);
                const tB = teamMap.get(f.teamBId);
                const linkedMatch = f.matchId ? matchMap.get(f.matchId) : undefined;
                return (
                  <div
                    key={f.id}
                    className="cp-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="text-[11px] font-bold uppercase text-[var(--cp-primary)]">
                        {f.stage.replace(/_/g, ' ')} • {linkedMatch?.status ?? f.status}
                      </div>
                      <div className="font-bold text-base text-[var(--cp-text)]">
                        {tA?.name ?? 'Team A'} vs {tB?.name ?? 'Team B'}
                      </div>
                      {linkedMatch?.resultSummary && (
                        <div className="text-xs font-semibold text-[var(--cp-success)]">
                          {linkedMatch.resultSummary}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {linkedMatch ? (
                        <>
                          <Link
                            href={`/matches/${linkedMatch.publicId}`}
                            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[var(--cp-surface-2)] text-xs font-semibold inline-flex items-center"
                          >
                            Live
                          </Link>
                          <Link
                            href={`/matches/${linkedMatch.publicId}/scorecard`}
                            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[var(--cp-surface-2)] text-xs font-semibold inline-flex items-center"
                          >
                            Scorecard
                          </Link>
                          {isAdmin && (
                            <Link
                              href={`/matches/${linkedMatch.publicId}/score`}
                              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[var(--cp-primary)] text-[var(--cp-primary-fg)] text-xs font-semibold inline-flex items-center"
                            >
                              Score
                            </Link>
                          )}
                        </>
                      ) : (
                        isAdmin && (
                          <Link
                            href={`/matches/new?tournamentId=${encodeURIComponent(
                              tournament.id
                            )}&fixtureId=${encodeURIComponent(f.id)}&teamAId=${encodeURIComponent(
                              f.teamAId
                            )}&teamBId=${encodeURIComponent(f.teamBId)}`}
                            className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[var(--cp-primary)] text-[var(--cp-primary-fg)] text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <Play className="w-3.5 h-3.5" /> Start Match
                          </Link>
                        )
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: STANDINGS */}
      {tab === 'standings' && (
        <div className="cp-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[var(--cp-surface-2)] text-[11px] uppercase text-[var(--cp-text-muted)]">
                <tr>
                  <th className="px-4 py-3">Team</th>
                  <th className="px-3 py-3 text-right">P</th>
                  <th className="px-3 py-3 text-right">W</th>
                  <th className="px-3 py-3 text-right">L</th>
                  <th className="px-3 py-3 text-right">T</th>
                  <th className="px-3 py-3 text-right">NRR</th>
                  <th className="px-4 py-3 text-right">Pts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--cp-border)]">
                {standings.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-6 text-center text-xs text-[var(--cp-text-muted)]">
                      No teams in standings yet.
                    </td>
                  </tr>
                ) : (
                  standings.map((row) => (
                    <tr key={row.teamId}>
                      <td className="px-4 py-3 font-semibold text-[var(--cp-text)]">
                        {row.teamName}{' '}
                        <span className="text-xs font-mono text-[var(--cp-text-muted)]">
                          ({row.shortName})
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums">{row.played}</td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums">{row.won}</td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums">{row.lost}</td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums">{row.tied}</td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-xs">
                        {row.netRunRate > 0 ? `+${row.netRunRate.toFixed(3)}` : row.netRunRate.toFixed(3)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-[var(--cp-primary)]">
                        {row.points}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Select / Add Teams Modal (Checkboxes + Inline Create) */}
      <ResponsiveDialog
        open={showAddTeams}
        onClose={() => setShowAddTeams(false)}
        title={`Select Teams — ${tournament.name}`}
      >
        <div className="space-y-3.5 text-sm">
          <div className="relative">
            <Search className="w-4 h-4 text-[var(--cp-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={teamSearch}
              onChange={(e) => setTeamSearch(e.target.value)}
              placeholder="Search teams..."
              className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)]"
            />
          </div>

          <div className="divide-y divide-[var(--cp-border)] border border-[var(--cp-border)] rounded-lg bg-[var(--cp-surface-2)] max-h-60 overflow-y-auto">
            {filteredTeamsModal.map((t) => {
              const checked = registeredTeamIds.has(t.id);
              const busy = Boolean(togglingTeamIds[t.id]);
              return (
                <button
                  key={t.id}
                  type="button"
                  disabled={busy}
                  onClick={() => handleToggleTournamentTeam(t, checked)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 text-left cursor-pointer ${
                    checked ? 'bg-[var(--cp-primary)]/10' : 'hover:bg-[var(--cp-surface)]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 ${
                        checked
                          ? 'bg-[var(--cp-primary)] border-[var(--cp-primary)] text-[var(--cp-primary-fg)]'
                          : 'border-[var(--cp-border)] bg-[var(--cp-surface)]'
                      }`}
                    >
                      {checked && <Check className="w-3.5 h-3.5" />}
                    </span>
                    <div className="min-w-0">
                      <div className="font-semibold text-xs sm:text-sm truncate">{t.name}</div>
                      <div className="text-[11px] text-[var(--cp-text-muted)]">
                        {t.shortName} • {t.players?.length ?? 0} players
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <form
            onSubmit={handleCreateAndAddTeam}
            className="space-y-1.5 pt-2 border-t border-[var(--cp-border)]"
          >
            <span className="text-xs font-semibold text-[var(--cp-text-muted)] block">
              Or Create & Add New Team
            </span>
            <div className="flex gap-2">
              <input
                type="text"
                value={newTeamName}
                onChange={(e) => setNewTeamName(e.target.value)}
                placeholder="Team name"
                className="flex-1 min-h-[42px] px-3 py-2 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)]"
              />
              <input
                type="text"
                value={newTeamShort}
                onChange={(e) => setNewTeamShort(e.target.value.toUpperCase().slice(0, 5))}
                placeholder="TAG"
                className="w-20 min-h-[42px] px-2 py-2 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)] font-mono uppercase"
              />
              <Button type="submit" variant="secondary" disabled={!newTeamName.trim()}>
                Add
              </Button>
            </div>
          </form>

          <Button type="button" className="w-full" onClick={() => setShowAddTeams(false)}>
            Done
          </Button>
        </div>
      </ResponsiveDialog>

      {/* Team Players Modal (Search + Checkbox Ticks) */}
      <ResponsiveDialog
        open={Boolean(rosterTeam)}
        onClose={() => setRosterTeamId(null)}
        title={rosterTeam ? `${rosterTeam.name} — Players` : 'Team Players'}
      >
        {rosterTeam && (
          <div className="space-y-3.5 text-sm">
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--cp-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={playerSearch}
                onChange={(e) => setPlayerSearch(e.target.value)}
                placeholder="Search players..."
                className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)]"
              />
            </div>

            <div className="divide-y divide-[var(--cp-border)] border border-[var(--cp-border)] rounded-lg bg-[var(--cp-surface-2)] max-h-60 overflow-y-auto">
              {filteredPlayersModal.map((p) => {
                const checked = rosterPlayerIds.has(p.id);
                const busy = Boolean(togglingPlayerIds[p.id]);
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={busy}
                    onClick={() => handleToggleRosterPlayer(rosterTeam, p, checked)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 text-left cursor-pointer ${
                      checked ? 'bg-[var(--cp-primary)]/10' : 'hover:bg-[var(--cp-surface)]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 ${
                          checked
                            ? 'bg-[var(--cp-primary)] border-[var(--cp-primary)] text-[var(--cp-primary-fg)]'
                            : 'border-[var(--cp-border)] bg-[var(--cp-surface)]'
                        }`}
                      >
                        {checked && <Check className="w-3.5 h-3.5" />}
                      </span>
                      <div className="min-w-0">
                        <div className="font-semibold text-xs sm:text-sm truncate">{p.name}</div>
                        <div className="text-[11px] text-[var(--cp-text-muted)]">
                          {p.playingRole || 'Player'}
                          {p.jerseyNumber != null ? ` • #${p.jerseyNumber}` : ''}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <form
              onSubmit={handleCreateAndAddPlayer}
              className="flex gap-2 pt-2 border-t border-[var(--cp-border)]"
            >
              <input
                type="text"
                value={newPlayerName}
                onChange={(e) => setNewPlayerName(e.target.value)}
                placeholder="Or create & add new player..."
                className="flex-1 min-h-[42px] px-3 py-2 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)]"
              />
              <Button type="submit" variant="secondary" disabled={!newPlayerName.trim()}>
                Create
              </Button>
            </form>

            <Button type="button" className="w-full" onClick={() => setRosterTeamId(null)}>
              Done
            </Button>
          </div>
        )}
      </ResponsiveDialog>
    </div>
  );
}
