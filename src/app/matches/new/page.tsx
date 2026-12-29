'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, Copy, Play, Plus, Sliders, Trash2, Trophy } from 'lucide-react';
import type { MatchConfig, MatchPreset, MatchRecord, Team, Tournament } from '@/types/cricket';
import { createBaseConfig } from '@/lib/presets/default-presets';
import { MatchConfigEditor } from '@/components/MatchConfigEditor';
import { getOrCreateDeviceId, saveMatchLocal, saveScoringTokenLocal } from '@/lib/offline/idb';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { AdminGuard } from '@/components/AdminGuard';

interface EditablePlayer {
  name: string;
  jerseyNumber: number | null;
  playingRole: string;
  isCaptain: boolean;
  isWicketkeeper: boolean;
  isPlayingXI: boolean;
  isSubstitute: boolean;
}

function makeDefaultRoster(prefix: string, count: number): EditablePlayer[] {
  return Array.from({ length: count }, (_, i) => ({
    name: `${prefix} Player ${i + 1}`,
    jerseyNumber: i + 1,
    playingRole: i === 0 ? 'Batter' : i === 1 ? 'Wicketkeeper' : 'All-rounder',
    isCaptain: i === 0,
    isWicketkeeper: i === 1,
    isPlayingXI: true,
    isSubstitute: false,
  }));
}

function NewMatchContent() {
  const searchParams = useSearchParams();
  const presetParam = searchParams.get('preset');
  const tournamentParam = searchParams.get('tournamentId');
  const fixtureParam = searchParams.get('fixtureId');
  const teamAParam = searchParams.get('teamAId');
  const teamBParam = searchParams.get('teamBId');

  const [presets, setPresets] = useState<MatchPreset[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [matchMode, setMatchMode] = useState<'independent' | 'tournament'>(
    tournamentParam ? 'tournament' : 'independent'
  );
  const [selectedTournamentId, setSelectedTournamentId] = useState<string>(tournamentParam ?? '');
  const [selectedFixtureId, setSelectedFixtureId] = useState<string>(fixtureParam ?? '');
  const [selectedPresetId, setSelectedPresetId] = useState<string>('');
  const [config, setConfig] = useState<MatchConfig>(createBaseConfig());
  const [showAdvancedConfig, setShowAdvancedConfig] = useState(false);

  const [matchName, setMatchName] = useState('');
  const [venueName, setVenueName] = useState('Arena Turf Ground');
  const [tossWinnerSide, setTossWinnerSide] = useState<'A' | 'B'>('A');
  const [tossDecision, setTossDecision] = useState<'bat' | 'bowl'>('bat');

  const [teamAName, setTeamAName] = useState('Royal Strikers');
  const [teamAShort, setTeamAShort] = useState('RST');
  const [teamAPlayers, setTeamAPlayers] = useState<EditablePlayer[]>(makeDefaultRoster('Striker', 6));

  const [teamBName, setTeamBName] = useState('Metro Titans');
  const [teamBShort, setTeamBShort] = useState('MTN');
  const [teamBPlayers, setTeamBPlayers] = useState<EditablePlayer[]>(makeDefaultRoster('Titan', 6));

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState<{ match: MatchRecord; scoringToken: string } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch('/api/presets').then((r) => r.json()),
      fetch('/api/teams').then((r) => r.json()),
      fetch('/api/tournaments').then((r) => r.json()),
    ])
      .then(([pData, tData, trData]) => {
        const list: MatchPreset[] = pData.presets ?? [];
        const loadedTeams: Team[] = tData.teams ?? [];
        const loadedTournaments: Tournament[] = trData.tournaments ?? [];
        setPresets(list);
        setTeams(loadedTeams);
        setTournaments(loadedTournaments);

        let initialPreset =
          list.find((p) => p.id === presetParam) ??
          list.find((p) => p.id === 'preset-t20') ??
          list[0];

        if (tournamentParam) {
          const tr = loadedTournaments.find((x) => x.id === tournamentParam);
          if (tr) {
            if (tr.venueName) setVenueName(tr.venueName);
            if (tr.defaultPresetId && !presetParam) {
              const tp = list.find((p) => p.id === tr.defaultPresetId);
              if (tp) initialPreset = tp;
            }
          }
        }

        if (initialPreset) {
          setSelectedPresetId(initialPreset.id);
          setConfig(structuredClone(initialPreset.config));
        }

        const buildRoster = (team: Team): EditablePlayer[] =>
          team.players && team.players.length >= 2
            ? team.players.map((p) => ({
                name: p.name,
                jerseyNumber: p.jerseyNumber ?? null,
                playingRole: p.playingRole ?? 'All-rounder',
                isCaptain: Boolean(p.isCaptain),
                isWicketkeeper: Boolean(p.isWicketkeeper),
                isPlayingXI: true,
                isSubstitute: false,
              }))
            : makeDefaultRoster(team.shortName, 6);

        if (teamAParam) {
          const tA = loadedTeams.find((x) => x.id === teamAParam);
          if (tA) {
            setTeamAName(tA.name);
            setTeamAShort(tA.shortName);
            setTeamAPlayers(buildRoster(tA));
          }
        }
        if (teamBParam) {
          const tB = loadedTeams.find((x) => x.id === teamBParam);
          if (tB) {
            setTeamBName(tB.name);
            setTeamBShort(tB.shortName);
            setTeamBPlayers(buildRoster(tB));
          }
        }
      })
      .catch(() => {});
  }, [presetParam, tournamentParam, teamAParam, teamBParam]);

  const applyPreset = (id: string) => {
    setSelectedPresetId(id);
    if (id === 'scratch') {
      setConfig(createBaseConfig({ formatLabel: 'Custom', oversPerInnings: 10 }));
      setShowAdvancedConfig(true);
      return;
    }
    const found = presets.find((p) => p.id === id);
    if (found) {
      setConfig(structuredClone(found.config));
    }
  };

  const applySavedTeam = (side: 'A' | 'B', teamId: string) => {
    const team = teams.find((t) => t.id === teamId);
    if (!team) return;
    const roster: EditablePlayer[] =
      team.players && team.players.length >= 2
        ? team.players.map((p) => ({
            name: p.name,
            jerseyNumber: p.jerseyNumber ?? null,
            playingRole: p.playingRole ?? 'All-rounder',
            isCaptain: Boolean(p.isCaptain),
            isWicketkeeper: Boolean(p.isWicketkeeper),
            isPlayingXI: true,
            isSubstitute: false,
          }))
        : makeDefaultRoster(team.shortName, Math.min(config.playersPerTeam, 6));

    if (side === 'A') {
      setTeamAName(team.name);
      setTeamAShort(team.shortName);
      setTeamAPlayers(roster);
    } else {
      setTeamBName(team.name);
      setTeamBShort(team.shortName);
      setTeamBPlayers(roster);
    }
  };

  const handleCreateMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      const res = await fetch('/api/matches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: matchName.trim() || `${teamAName} vs ${teamBName}`,
          formatLabel: config.formatLabel,
          category: config.category,
          venueName,
          tournamentId:
            matchMode === 'tournament' && selectedTournamentId ? selectedTournamentId : undefined,
          fixtureId:
            matchMode === 'tournament' && selectedFixtureId ? selectedFixtureId : undefined,
          tossWinnerSide,
          tossDecision,
          config,
          teamA: { name: teamAName, shortName: teamAShort, players: teamAPlayers },
          teamB: { name: teamBName, shortName: teamBShort, players: teamBPlayers },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to create match');
      } else {
        const deviceId = getOrCreateDeviceId();
        await saveMatchLocal(data.match);
        await saveScoringTokenLocal(data.match.id, data.scoringToken, deviceId);
        await saveScoringTokenLocal(data.match.publicId, data.scoringToken, deviceId);
        setCreated(data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error');
    } finally {
      setSubmitting(false);
    }
  };

  if (created) {
    const publicUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}/matches/${created.match.publicId}`
        : `/matches/${created.match.publicId}`;
    const scorerUrl = `${publicUrl}/score?token=${encodeURIComponent(created.scoringToken)}`;

    return (
      <div className="max-w-2xl mx-auto cp-card p-6 space-y-6">
        <div className="flex items-center gap-3 text-[var(--cp-success)]">
          <CheckCircle2 className="w-7 h-7 shrink-0" />
          <div>
            <h1 className="text-xl font-bold text-[var(--cp-text)]">Match Created!</h1>
            <p className="text-sm text-[var(--cp-text-muted)]">
              {created.match.name} • Public ID:{' '}
              <span className="font-mono">{created.match.publicId}</span>
            </p>
          </div>
        </div>

        <div className="space-y-4 text-sm">
          <div className="p-4 rounded-lg bg-[var(--cp-surface-2)] border border-[var(--cp-border)] space-y-1.5">
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--cp-text-muted)]">
              Public Spectator URL (Read-Only)
            </div>
            <div className="font-mono text-xs break-all text-[var(--cp-text)]">{publicUrl}</div>
          </div>

          <div className="p-4 rounded-lg bg-[var(--cp-surface-2)] border border-[var(--cp-primary)]/40 space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--cp-primary)]">
              Private Scorer Token (Saved to this device)
            </div>
            <div className="font-mono text-xs break-all text-[var(--cp-text)]">
              {created.scoringToken}
            </div>
            <Button
              size="sm"
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(scorerUrl);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
            >
              <Copy className="w-3.5 h-3.5" />
              {copied ? 'Copied Scorer Link!' : 'Copy Private Scorer Link'}
            </Button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <Link
            href={`/matches/${created.match.publicId}/score`}
            className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[var(--cp-primary)] text-[var(--cp-primary-fg)] font-bold text-sm"
          >
            <Play className="w-4 h-4" />
            Launch Live Scoring
          </Link>
          <Link
            href={`/matches/${created.match.publicId}`}
            className="min-h-[44px] inline-flex items-center justify-center px-5 py-3 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface)] font-semibold text-sm"
          >
            View Public Board
          </Link>
        </div>
      </div>
    );
  }

  const inputCls =
    'w-full min-h-[44px] px-3 py-2 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)] text-[var(--cp-text)]';

  return (
    <form onSubmit={handleCreateMatch} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[var(--cp-border)] pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[var(--cp-text)]">Create New Match</h1>
          <p className="text-sm text-[var(--cp-text-muted)]">
            Pick a preset, load custom rules, or configure every rule from scratch.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => setShowAdvancedConfig((v) => !v)}
        >
          <Sliders className="w-4 h-4 text-[var(--cp-primary)]" />
          {showAdvancedConfig ? 'Hide Rules' : 'Customize Rules'}
        </Button>
      </div>

      {/* Match Mode: Single Independent vs Use Tournament Data */}
      <div className="cp-card p-4 sm:p-5 space-y-3">
        <div className="text-xs font-bold uppercase tracking-wider text-[var(--cp-text-muted)]">
          Match Type
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              setMatchMode('independent');
              setSelectedTournamentId('');
              setSelectedFixtureId('');
            }}
            className={`min-h-[52px] px-4 py-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
              matchMode === 'independent'
                ? 'bg-[var(--cp-primary)] text-[var(--cp-primary-fg)] border-transparent'
                : 'bg-[var(--cp-surface-2)] border-[var(--cp-border)] text-[var(--cp-text)]'
            }`}
          >
            <div className="font-bold text-sm">Single Match (Independent)</div>
            <div className="text-[11px] opacity-85">
              Standalone match — does not affect any tournament standings.
            </div>
          </button>
          <button
            type="button"
            onClick={() => setMatchMode('tournament')}
            className={`min-h-[52px] px-4 py-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
              matchMode === 'tournament'
                ? 'bg-[var(--cp-primary)] text-[var(--cp-primary-fg)] border-transparent'
                : 'bg-[var(--cp-surface-2)] border-[var(--cp-border)] text-[var(--cp-text)]'
            }`}
          >
            <div className="font-bold text-sm flex items-center gap-1.5">
              <Trophy className="w-4 h-4" /> Use Tournament Data
            </div>
            <div className="text-[11px] opacity-85">
              Pull registered teams, players, venue & preset from a tournament.
            </div>
          </button>
        </div>

        {matchMode === 'tournament' && (
          <div className="pt-2 space-y-1.5">
            <span className="text-xs font-semibold text-[var(--cp-text-muted)] block">
              Select Tournament
            </span>
            <Select
              ariaLabel="Select Tournament"
              value={selectedTournamentId}
              onChange={(trId) => {
                setSelectedTournamentId(trId);
                setSelectedFixtureId('');
                const tr = tournaments.find((x) => x.id === trId);
                if (tr?.venueName) setVenueName(tr.venueName);
                if (tr?.defaultPresetId) applyPreset(tr.defaultPresetId);
              }}
              placeholder="Choose a tournament..."
              options={tournaments.map((tr) => ({
                value: tr.id,
                label: tr.name,
                sublabel: `${tr.teamIds.length} teams`,
              }))}
            />
          </div>
        )}
      </div>

      {/* Step 1: Preset Selection */}
      <div className="cp-card p-4 sm:p-5 space-y-3">
        <div className="text-xs font-bold uppercase tracking-wider text-[var(--cp-text-muted)]">
          1. Starting Template (Optional)
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {presets.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p.id)}
              className={`min-h-[56px] p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                selectedPresetId === p.id
                  ? 'bg-[var(--cp-primary)] text-[var(--cp-primary-fg)] border-transparent'
                  : 'bg-[var(--cp-surface-2)] hover:border-[var(--cp-primary)] border-[var(--cp-border)] text-[var(--cp-text)]'
              }`}
            >
              <div className="font-bold text-xs">{p.name}</div>
              <div className="text-[11px] opacity-80 mt-0.5">
                {p.config.oversPerInnings ?? '∞'} ov • {p.config.ballsPerOver}b
              </div>
            </button>
          ))}
          <button
            type="button"
            onClick={() => applyPreset('scratch')}
            className={`min-h-[56px] p-3 rounded-lg border text-left transition-colors cursor-pointer ${
              selectedPresetId === 'scratch'
                ? 'bg-[var(--cp-primary)] text-[var(--cp-primary-fg)] border-transparent'
                : 'bg-[var(--cp-surface-2)] hover:border-[var(--cp-primary)] border-[var(--cp-border)] text-[var(--cp-text)]'
            }`}
          >
            <div className="font-bold text-xs">From Scratch</div>
            <div className="text-[11px] opacity-80 mt-0.5">Full custom rules</div>
          </button>
        </div>
      </div>

      {/* Step 2: Match Details */}
      <div className="cp-card p-4 sm:p-5 space-y-4">
        <div className="text-xs font-bold uppercase tracking-wider text-[var(--cp-text-muted)]">
          2. Match Details & Toss
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
          <label className="space-y-1">
            <span className="text-xs font-semibold text-[var(--cp-text-muted)]">Match Name</span>
            <input
              type="text"
              value={matchName}
              onChange={(e) => setMatchName(e.target.value)}
              placeholder={`${teamAName} vs ${teamBName}`}
              className={inputCls}
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-[var(--cp-text-muted)]">Venue</span>
            <input
              type="text"
              value={venueName}
              onChange={(e) => setVenueName(e.target.value)}
              className={inputCls}
            />
          </label>
          <div className="space-y-1">
            <span className="text-xs font-semibold text-[var(--cp-text-muted)] block">
              Toss Winner
            </span>
            <Select
              ariaLabel="Toss winner"
              value={tossWinnerSide}
              onChange={(v) => setTossWinnerSide(v as 'A' | 'B')}
              options={[
                { value: 'A', label: teamAName },
                { value: 'B', label: teamBName },
              ]}
            />
          </div>
          <div className="space-y-1">
            <span className="text-xs font-semibold text-[var(--cp-text-muted)] block">
              Toss Decision
            </span>
            <Select
              ariaLabel="Toss decision"
              value={tossDecision}
              onChange={(v) => setTossDecision(v as 'bat' | 'bowl')}
              options={[
                { value: 'bat', label: 'Bat First' },
                { value: 'bowl', label: 'Bowl First' },
              ]}
            />
          </div>
          <label className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)] min-h-[44px] cursor-pointer">
            <span className="text-xs font-semibold text-[var(--cp-text)]">
              Free Hit on No-Ball
            </span>
            <input
              type="checkbox"
              checked={config.bowling.freeHitOnNoBall}
              onChange={(e) =>
                setConfig((prev) => ({
                  ...prev,
                  bowling: { ...prev.bowling, freeHitOnNoBall: e.target.checked },
                }))
              }
              className="w-4 h-4 accent-[var(--cp-primary)] cursor-pointer"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-[var(--cp-text-muted)]">
              No-Ball Extra Runs
            </span>
            <input
              type="number"
              min={0}
              max={6}
              value={config.extras.noBallRuns}
              onChange={(e) =>
                setConfig((prev) => ({
                  ...prev,
                  extras: { ...prev.extras, noBallRuns: Math.max(0, Number(e.target.value) || 0) },
                }))
              }
              className={inputCls}
            />
          </label>
        </div>
      </div>

      {showAdvancedConfig && <MatchConfigEditor config={config} onChange={setConfig} />}

      {/* Step 3: Teams & Players */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {(
          [
            {
              side: 'A' as const,
              name: teamAName,
              setName: setTeamAName,
              short: teamAShort,
              setShort: setTeamAShort,
              players: teamAPlayers,
              setPlayers: setTeamAPlayers,
            },
            {
              side: 'B' as const,
              name: teamBName,
              setName: setTeamBName,
              short: teamBShort,
              setShort: setTeamBShort,
              players: teamBPlayers,
              setPlayers: setTeamBPlayers,
            },
          ] as const
        ).map((t) => (
          <div key={t.side} className="cp-card p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--cp-text-muted)]">
                Team {t.side}
              </span>
              {(() => {
                const activeTournament =
                  matchMode === 'tournament' && selectedTournamentId
                    ? tournaments.find((tr) => tr.id === selectedTournamentId)
                    : null;
                const selectableTeams = activeTournament
                  ? teams.filter((st) => activeTournament.teamIds.includes(st.id))
                  : teams;
                return selectableTeams.length > 0 ? (
                  <Select
                    ariaLabel={`Load saved team for Team ${t.side}`}
                    value=""
                    placeholder={
                      activeTournament ? 'Pick tournament team...' : 'Load saved team...'
                    }
                    className="w-48"
                    onChange={(val) => applySavedTeam(t.side, val)}
                    options={selectableTeams.map((st) => ({
                      value: st.id,
                      label: st.name,
                      sublabel: `${st.shortName} • ${st.players?.length ?? 0}p`,
                    }))}
                  />
                ) : null;
              })()}
            </div>

            <div className="grid grid-cols-3 gap-3 text-sm">
              <input
                type="text"
                value={t.name}
                onChange={(e) => t.setName(e.target.value)}
                placeholder="Team Name"
                required
                className={`col-span-2 font-semibold ${inputCls}`}
              />
              <input
                type="text"
                value={t.short}
                onChange={(e) => t.setShort(e.target.value.toUpperCase().slice(0, 5))}
                placeholder="TAG"
                required
                className={`font-mono uppercase ${inputCls}`}
              />
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {t.players.map((p, idx) => (
                <div key={idx} className="flex items-center gap-2 text-sm">
                  <span className="w-5 text-xs font-mono text-[var(--cp-text-muted)]">
                    {idx + 1}.
                  </span>
                  <input
                    type="text"
                    value={p.name}
                    onChange={(e) => {
                      const next = [...t.players];
                      next[idx] = { ...next[idx], name: e.target.value };
                      t.setPlayers(next);
                    }}
                    className="flex-1 min-h-[40px] px-2.5 py-1.5 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)]"
                  />
                  <button
                    type="button"
                    aria-label="Remove player"
                    onClick={() => {
                      if (t.players.length <= 2) return;
                      t.setPlayers(t.players.filter((_, i) => i !== idx));
                    }}
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[var(--cp-text-muted)] hover:text-[var(--cp-danger)]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() =>
                t.setPlayers([
                  ...t.players,
                  {
                    name: `${t.short} Player ${t.players.length + 1}`,
                    jerseyNumber: t.players.length + 1,
                    playingRole: 'All-rounder',
                    isCaptain: false,
                    isWicketkeeper: false,
                    isPlayingXI: true,
                    isSubstitute: false,
                  },
                ])
              }
              className="min-h-[38px] inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--cp-primary)] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Player
            </button>
          </div>
        ))}
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-[var(--cp-danger)]/10 border border-[var(--cp-danger)]/30 text-sm text-[var(--cp-danger)] font-medium">
          {error}
        </div>
      )}

      <div className="flex justify-end">
        <Button type="submit" size="lg" disabled={submitting} className="w-full sm:w-auto">
          <Play className="w-4 h-4" />
          {submitting ? 'Creating Match...' : 'Create Match & Generate Scorer Key'}
        </Button>
      </div>
    </form>
  );
}

export default function NewMatchPage() {
  return (
    <AdminGuard title="Admin Sign In Required to Create Matches">
      <Suspense
        fallback={
          <div className="p-8 text-sm text-[var(--cp-text-muted)]">Loading match builder...</div>
        }
      >
        <NewMatchContent />
      </Suspense>
    </AdminGuard>
  );
}
