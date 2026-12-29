'use client';

import React, { useMemo, useState } from 'react';
import { Award, Flame, Search, Shield, Trophy, Zap } from 'lucide-react';
import type { MatchRecord, Tournament } from '@/types/cricket';
import { recomputeMatchState } from '@/lib/scoring-engine/engine';
import { Select } from '@/components/ui/Select';

interface BatterAgg {
  name: string;
  innings: number;
  notOuts: number;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  highest: number;
  highestNotOut: boolean;
}

interface BowlerAgg {
  name: string;
  wickets: number;
  runs: number;
  balls: number;
  maidens: number;
  bestWickets: number;
  bestRuns: number;
}

interface TeamAgg {
  name: string;
  shortName: string;
  matches: number;
  wins: number;
  losses: number;
  ties: number;
  highestScore: number;
}

function formatOversFromBalls(balls: number, bpo = 6): string {
  const ov = Math.floor(balls / bpo);
  const rem = balls % bpo;
  return `${ov}.${rem}`;
}

export function StatsClient({
  matches,
  tournaments,
}: {
  matches: MatchRecord[];
  tournaments: Tournament[];
}) {
  const [tournamentFilter, setTournamentFilter] = useState<string>('all');
  const [query, setQuery] = useState<string>('');
  const [mobileTab, setMobileTab] = useState<'batting' | 'bowling' | 'teams'>('batting');

  const filteredMatches = useMemo(() => {
    return matches.filter((m) => {
      if (tournamentFilter === 'all') return true;
      if (tournamentFilter === 'independent') return !m.tournamentId;
      return m.tournamentId === tournamentFilter;
    });
  }, [matches, tournamentFilter]);

  const computed = useMemo(() => {
    const batters = new Map<string, BatterAgg>();
    const bowlers = new Map<string, BowlerAgg>();
    const teams = new Map<string, TeamAgg>();

    let totalRuns = 0;
    let totalWickets = 0;
    let totalFours = 0;
    let totalSixes = 0;

    for (const m of filteredMatches) {
      const state = m.snapshotState ?? recomputeMatchState(m);

      // Team aggregation
      const ensureTeam = (side: 'A' | 'B') => {
        const tm = m.teams[side];
        const key = tm.name;
        const cur = teams.get(key) ?? {
          name: tm.name,
          shortName: tm.shortName,
          matches: 0,
          wins: 0,
          losses: 0,
          ties: 0,
          highestScore: 0,
        };
        teams.set(key, cur);
        return cur;
      };

      const tA = ensureTeam('A');
      const tB = ensureTeam('B');
      if (state.status === 'completed') {
        tA.matches += 1;
        tB.matches += 1;
        if (state.winnerSide === 'A') {
          tA.wins += 1;
          tB.losses += 1;
        } else if (state.winnerSide === 'B') {
          tB.wins += 1;
          tA.losses += 1;
        } else {
          tA.ties += 1;
          tB.ties += 1;
        }
      }

      for (const inn of Object.values(state.innings)) {
        totalRuns += inn.totalRuns;
        totalWickets += inn.totalWickets;
        const batTeam = inn.battingSide === 'A' ? tA : tB;
        if (inn.totalRuns > batTeam.highestScore) {
          batTeam.highestScore = inn.totalRuns;
        }

        for (const b of Object.values(inn.batters)) {
          if (b.balls === 0 && b.runs === 0 && !b.isOut) continue;
          totalFours += b.fours;
          totalSixes += b.sixes;
          const cur = batters.get(b.name) ?? {
            name: b.name,
            innings: 0,
            notOuts: 0,
            runs: 0,
            balls: 0,
            fours: 0,
            sixes: 0,
            highest: 0,
            highestNotOut: false,
          };
          cur.innings += 1;
          if (!b.isOut) cur.notOuts += 1;
          cur.runs += b.runs;
          cur.balls += b.balls;
          cur.fours += b.fours;
          cur.sixes += b.sixes;
          if (b.runs > cur.highest || (b.runs === cur.highest && !b.isOut)) {
            cur.highest = b.runs;
            cur.highestNotOut = !b.isOut;
          }
          batters.set(b.name, cur);
        }

        for (const bw of Object.values(inn.bowlers)) {
          if (bw.legalBalls === 0 && bw.runsConceded === 0 && bw.wickets === 0) continue;
          const cur = bowlers.get(bw.name) ?? {
            name: bw.name,
            wickets: 0,
            runs: 0,
            balls: 0,
            maidens: 0,
            bestWickets: 0,
            bestRuns: 999,
          };
          cur.wickets += bw.wickets;
          cur.runs += bw.runsConceded;
          cur.balls += bw.legalBalls;
          cur.maidens += bw.maidens;
          if (
            bw.wickets > cur.bestWickets ||
            (bw.wickets === cur.bestWickets && bw.runsConceded < cur.bestRuns)
          ) {
            cur.bestWickets = bw.wickets;
            cur.bestRuns = bw.runsConceded;
          }
          bowlers.set(bw.name, cur);
        }
      }
    }

    const q = query.trim().toLowerCase();

    const battingList = Array.from(batters.values())
      .filter((b) => !q || b.name.toLowerCase().includes(q))
      .sort((a, b) => b.runs - a.runs || a.balls - b.balls);

    const bowlingList = Array.from(bowlers.values())
      .filter((b) => !q || b.name.toLowerCase().includes(q))
      .sort((a, b) => b.wickets - a.wickets || a.runs - b.runs);

    const teamList = Array.from(teams.values())
      .filter((t) => !q || t.name.toLowerCase().includes(q) || t.shortName.toLowerCase().includes(q))
      .sort((a, b) => b.wins - a.wins || b.highestScore - a.highestScore);

    const topScore = [...battingList].sort((a, b) => b.highest - a.highest)[0] ?? null;
    const mostSixes = [...battingList].sort((a, b) => b.sixes - a.sixes)[0] ?? null;
    const bestBowling = bowlingList[0] ?? null;

    return {
      totalRuns,
      totalWickets,
      totalFours,
      totalSixes,
      battingList,
      bowlingList,
      teamList,
      topScore,
      mostSixes,
      bestBowling,
    };
  }, [filteredMatches, query]);

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header */}
      <div className="border-b border-[var(--cp-border)] pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[var(--cp-text)]">
            Statistics & Leaderboards
          </h1>
          <p className="text-xs sm:text-sm text-[var(--cp-text-muted)]">
            Batting, bowling, and team records across matches and tournaments.
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-2 sm:items-center w-full sm:w-auto">
          <div className="relative flex-1 sm:w-52">
            <Search className="w-4 h-4 text-[var(--cp-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search player or team..."
              className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface)] text-xs sm:text-sm"
            />
          </div>
          <Select
            ariaLabel="Filter stats by tournament"
            value={tournamentFilter}
            onChange={setTournamentFilter}
            className="sm:w-52"
            options={[
              { value: 'all', label: 'All Matches' },
              { value: 'independent', label: 'Single Matches Only' },
              ...tournaments.map((t) => ({ value: t.id, label: t.name })),
            ]}
          />
        </div>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <div className="cp-card p-3 sm:p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase text-[var(--cp-text-muted)]">
              Matches
            </div>
            <div className="text-xl sm:text-2xl font-bold tabular-nums mt-0.5">
              {filteredMatches.length}
            </div>
          </div>
          <Trophy className="w-4 h-4 text-[var(--cp-primary)]" />
        </div>
        <div className="cp-card p-3 sm:p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase text-[var(--cp-text-muted)]">
              Total Runs
            </div>
            <div className="text-xl sm:text-2xl font-bold tabular-nums mt-0.5">
              {computed.totalRuns}
            </div>
          </div>
          <Flame className="w-4 h-4 text-[var(--cp-primary)]" />
        </div>
        <div className="cp-card p-3 sm:p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase text-[var(--cp-text-muted)]">
              Wickets
            </div>
            <div className="text-xl sm:text-2xl font-bold tabular-nums mt-0.5">
              {computed.totalWickets}
            </div>
          </div>
          <Award className="w-4 h-4 text-[var(--cp-danger)]" />
        </div>
        <div className="cp-card p-3 sm:p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase text-[var(--cp-text-muted)]">
              4s / 6s
            </div>
            <div className="text-xl sm:text-2xl font-bold tabular-nums mt-0.5">
              {computed.totalFours}{' '}
              <span className="text-xs font-normal text-[var(--cp-text-muted)]">
                / {computed.totalSixes}
              </span>
            </div>
          </div>
          <Zap className="w-4 h-4 text-[var(--cp-success)]" />
        </div>
      </div>

      {/* Highlights Strip */}
      {(computed.topScore || computed.bestBowling || computed.mostSixes) && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-4">
          {computed.topScore && (
            <div className="cp-card p-3.5 border-l-4 border-l-[var(--cp-primary)]">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--cp-text-muted)]">
                Highest Score
              </div>
              <div className="flex items-baseline justify-between mt-1">
                <span className="font-bold text-sm truncate pr-2">{computed.topScore.name}</span>
                <span className="font-mono font-black text-lg text-[var(--cp-primary)]">
                  {computed.topScore.highest}
                  {computed.topScore.highestNotOut ? '*' : ''}
                </span>
              </div>
            </div>
          )}
          {computed.bestBowling && (
            <div className="cp-card p-3.5 border-l-4 border-l-[var(--cp-danger)]">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--cp-text-muted)]">
                Best Bowling
              </div>
              <div className="flex items-baseline justify-between mt-1">
                <span className="font-bold text-sm truncate pr-2">{computed.bestBowling.name}</span>
                <span className="font-mono font-black text-lg text-[var(--cp-danger)]">
                  {computed.bestBowling.bestWickets}-{computed.bestBowling.bestRuns === 999 ? 0 : computed.bestBowling.bestRuns}
                </span>
              </div>
            </div>
          )}
          {computed.mostSixes && (
            <div className="cp-card p-3.5 border-l-4 border-l-[var(--cp-success)]">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--cp-text-muted)]">
                Most Sixes
              </div>
              <div className="flex items-baseline justify-between mt-1">
                <span className="font-bold text-sm truncate pr-2">{computed.mostSixes.name}</span>
                <span className="font-mono font-black text-lg text-[var(--cp-success)]">
                  {computed.mostSixes.sixes}×6
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Mobile Segmented Tabs */}
      <div className="grid grid-cols-3 gap-1.5 md:hidden bg-[var(--cp-surface)] p-1 rounded-xl border border-[var(--cp-border)]">
        {(
          [
            { id: 'batting', label: 'Batting' },
            { id: 'bowling', label: 'Bowling' },
            { id: 'teams', label: 'Teams' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setMobileTab(tab.id)}
            className={`min-h-[38px] rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              mobileTab === tab.id
                ? 'bg-[var(--cp-primary)] text-[var(--cp-primary-fg)]'
                : 'text-[var(--cp-text-muted)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* MOBILE RANKED CARDS */}
      <div className="md:hidden space-y-2.5">
        {mobileTab === 'batting' &&
          (computed.battingList.length === 0 ? (
            <div className="cp-card p-6 text-center text-xs text-[var(--cp-text-muted)]">
              No batting records yet.
            </div>
          ) : (
            computed.battingList.slice(0, 20).map((b, idx) => {
              const sr = b.balls > 0 ? ((b.runs / b.balls) * 100).toFixed(1) : '0.0';
              const outs = b.innings - b.notOuts;
              const avg = outs > 0 ? (b.runs / outs).toFixed(1) : b.runs.toFixed(1);
              return (
                <div key={b.name} className="cp-card p-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-7 h-7 rounded-lg bg-[var(--cp-surface-2)] text-xs font-black flex items-center justify-center shrink-0 text-[var(--cp-primary)]">
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="font-bold text-sm truncate">{b.name}</div>
                      <div className="text-[11px] font-mono text-[var(--cp-text-muted)]">
                        {b.innings} inn • HS {b.highest}
                        {b.highestNotOut ? '*' : ''} • Avg {avg} • SR {sr}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono font-black text-lg text-[var(--cp-primary)] leading-none">
                      {b.runs}
                    </div>
                    <div className="text-[10px] font-mono text-[var(--cp-text-muted)] mt-0.5">
                      {b.balls}b • {b.fours}×4 {b.sixes}×6
                    </div>
                  </div>
                </div>
              );
            })
          ))}

        {mobileTab === 'bowling' &&
          (computed.bowlingList.length === 0 ? (
            <div className="cp-card p-6 text-center text-xs text-[var(--cp-text-muted)]">
              No bowling records yet.
            </div>
          ) : (
            computed.bowlingList.slice(0, 20).map((b, idx) => {
              const econ = b.balls > 0 ? ((b.runs / b.balls) * 6).toFixed(2) : '0.00';
              return (
                <div key={b.name} className="cp-card p-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-7 h-7 rounded-lg bg-[var(--cp-surface-2)] text-xs font-black flex items-center justify-center shrink-0 text-[var(--cp-danger)]">
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="font-bold text-sm truncate">{b.name}</div>
                      <div className="text-[11px] font-mono text-[var(--cp-text-muted)]">
                        {formatOversFromBalls(b.balls)} ov • Econ {econ} • BBI {b.bestWickets}-
                        {b.bestRuns === 999 ? 0 : b.bestRuns}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono font-black text-lg text-[var(--cp-danger)] leading-none">
                      {b.wickets}w
                    </div>
                    <div className="text-[10px] font-mono text-[var(--cp-text-muted)] mt-0.5">
                      {b.runs} runs • {b.maidens}m
                    </div>
                  </div>
                </div>
              );
            })
          ))}

        {mobileTab === 'teams' &&
          (computed.teamList.length === 0 ? (
            <div className="cp-card p-6 text-center text-xs text-[var(--cp-text-muted)]">
              No team records yet.
            </div>
          ) : (
            computed.teamList.map((tm, idx) => {
              const winPct = tm.matches > 0 ? Math.round((tm.wins / tm.matches) * 100) : 0;
              return (
                <div key={tm.name} className="cp-card p-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-7 h-7 rounded-lg bg-[var(--cp-surface-2)] text-xs font-black flex items-center justify-center shrink-0">
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="font-bold text-sm truncate">{tm.name}</div>
                      <div className="text-[11px] font-mono text-[var(--cp-text-muted)]">
                        {tm.matches}M • {tm.wins}W-{tm.losses}L • HS {tm.highestScore}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0 font-mono font-black text-base text-[var(--cp-success)]">
                    {winPct}%
                  </div>
                </div>
              );
            })
          ))}
      </div>

      {/* DESKTOP TABLES */}
      <div className="hidden md:grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Run Scorers */}
        <div className="cp-card overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--cp-border)] font-bold text-sm flex items-center justify-between">
            <span>Top Run Scorers</span>
            <span className="text-xs font-normal text-[var(--cp-text-muted)]">
              {computed.battingList.length} batters
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[var(--cp-surface-2)] text-[11px] uppercase text-[var(--cp-text-muted)]">
                <tr>
                  <th className="px-4 py-2.5">Batter</th>
                  <th className="px-2.5 py-2.5 text-right">Inn</th>
                  <th className="px-2.5 py-2.5 text-right">Runs</th>
                  <th className="px-2.5 py-2.5 text-right">HS</th>
                  <th className="px-2.5 py-2.5 text-right">SR</th>
                  <th className="px-4 py-2.5 text-right">4s / 6s</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--cp-border)]">
                {computed.battingList.slice(0, 15).map((b, idx) => {
                  const sr = b.balls > 0 ? ((b.runs / b.balls) * 100).toFixed(1) : '0.0';
                  return (
                    <tr key={b.name}>
                      <td className="px-4 py-2.5 font-semibold">
                        <span className="text-xs font-mono text-[var(--cp-text-muted)] mr-2">
                          #{idx + 1}
                        </span>
                        {b.name}
                      </td>
                      <td className="px-2.5 py-2.5 text-right font-mono tabular-nums text-xs">
                        {b.innings}
                      </td>
                      <td className="px-2.5 py-2.5 text-right font-mono font-bold tabular-nums text-[var(--cp-primary)]">
                        {b.runs}
                      </td>
                      <td className="px-2.5 py-2.5 text-right font-mono tabular-nums text-xs">
                        {b.highest}
                        {b.highestNotOut ? '*' : ''}
                      </td>
                      <td className="px-2.5 py-2.5 text-right font-mono tabular-nums text-xs">
                        {sr}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-xs">
                        {b.fours} / {b.sixes}
                      </td>
                    </tr>
                  );
                })}
                {computed.battingList.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-xs text-[var(--cp-text-muted)]">
                      No batting statistics recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Top Wicket Takers */}
        <div className="cp-card overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--cp-border)] font-bold text-sm flex items-center justify-between">
            <span>Top Wicket Takers</span>
            <span className="text-xs font-normal text-[var(--cp-text-muted)]">
              {computed.bowlingList.length} bowlers
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[var(--cp-surface-2)] text-[11px] uppercase text-[var(--cp-text-muted)]">
                <tr>
                  <th className="px-4 py-2.5">Bowler</th>
                  <th className="px-2.5 py-2.5 text-right">Ov</th>
                  <th className="px-2.5 py-2.5 text-right">Wkts</th>
                  <th className="px-2.5 py-2.5 text-right">Runs</th>
                  <th className="px-2.5 py-2.5 text-right">Econ</th>
                  <th className="px-4 py-2.5 text-right">BBI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--cp-border)]">
                {computed.bowlingList.slice(0, 15).map((b, idx) => {
                  const econ = b.balls > 0 ? ((b.runs / b.balls) * 6).toFixed(2) : '0.00';
                  return (
                    <tr key={b.name}>
                      <td className="px-4 py-2.5 font-semibold">
                        <span className="text-xs font-mono text-[var(--cp-text-muted)] mr-2">
                          #{idx + 1}
                        </span>
                        {b.name}
                      </td>
                      <td className="px-2.5 py-2.5 text-right font-mono tabular-nums text-xs">
                        {formatOversFromBalls(b.balls)}
                      </td>
                      <td className="px-2.5 py-2.5 text-right font-mono font-bold tabular-nums text-[var(--cp-danger)]">
                        {b.wickets}
                      </td>
                      <td className="px-2.5 py-2.5 text-right font-mono tabular-nums text-xs">
                        {b.runs}
                      </td>
                      <td className="px-2.5 py-2.5 text-right font-mono tabular-nums text-xs">
                        {econ}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-xs">
                        {b.bestWickets}-{b.bestRuns === 999 ? 0 : b.bestRuns}
                      </td>
                    </tr>
                  );
                })}
                {computed.bowlingList.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-xs text-[var(--cp-text-muted)]">
                      No bowling statistics recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Team Records Table (Full Width) */}
        <div className="cp-card overflow-hidden lg:col-span-2">
          <div className="px-4 py-3 border-b border-[var(--cp-border)] font-bold text-sm flex items-center gap-2">
            <Shield className="w-4 h-4 text-[var(--cp-primary)]" />
            <span>Team Leaderboard</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[var(--cp-surface-2)] text-[11px] uppercase text-[var(--cp-text-muted)]">
                <tr>
                  <th className="px-4 py-2.5">Team</th>
                  <th className="px-3 py-2.5 text-right">Matches</th>
                  <th className="px-3 py-2.5 text-right">Won</th>
                  <th className="px-3 py-2.5 text-right">Lost</th>
                  <th className="px-3 py-2.5 text-right">Tied</th>
                  <th className="px-3 py-2.5 text-right">Win %</th>
                  <th className="px-4 py-2.5 text-right">Highest Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--cp-border)]">
                {computed.teamList.map((tm) => {
                  const winPct = tm.matches > 0 ? Math.round((tm.wins / tm.matches) * 100) : 0;
                  return (
                    <tr key={tm.name}>
                      <td className="px-4 py-2.5 font-semibold">
                        {tm.name}{' '}
                        <span className="text-xs font-mono text-[var(--cp-text-muted)]">
                          ({tm.shortName})
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">{tm.matches}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[var(--cp-success)] font-bold">
                        {tm.wins}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">{tm.losses}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">{tm.ties}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold">
                        {winPct}%
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums font-bold text-[var(--cp-primary)]">
                        {tm.highestScore}
                      </td>
                    </tr>
                  );
                })}
                {computed.teamList.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-6 text-center text-xs text-[var(--cp-text-muted)]">
                      No team statistics recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
