'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Printer, Zap } from 'lucide-react';
import { useLiveMatch } from '@/lib/hooks/useLiveMatch';
import type { MatchRecord, MatchState } from '@/types/cricket';
import { Button } from '@/components/ui/Button';

export function ScorecardClient({
  matchId,
  initialMatch,
  initialState,
}: {
  matchId: string;
  initialMatch: MatchRecord | null;
  initialState: MatchState | null;
}) {
  const { match, state, loading, error } = useLiveMatch(matchId, { initialMatch, initialState });

  if (loading) return <div className="p-8 text-sm text-[var(--cp-text-muted)]">Loading scorecard...</div>;
  if (error || !match || !state) {
    return <div className="p-8 text-sm text-[var(--cp-danger)]">{error ?? 'Match not found'}</div>;
  }

  const inningsList = Object.values(state.innings);

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-[var(--cp-border)] pb-4">
        <div className="flex items-center gap-3">
          <Link
            href={`/matches/${match.publicId}`}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface)]"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-[var(--cp-text)]">
              {match.name} — Scorecard
            </h1>
            <p className="text-xs text-[var(--cp-text-muted)]">
              {match.config.formatLabel || 'Custom'} • {match.venueName || 'Venue TBD'}
            </p>
          </div>
        </div>
        <Button size="sm" onClick={() => window.print()}>
          <Printer className="w-4 h-4" /> Print / PDF
        </Button>
      </div>

      {state.resultSummary && (
        <div className="p-3 rounded-lg bg-[var(--cp-success)]/12 border border-[var(--cp-success)]/30 text-[var(--cp-success)] font-bold text-sm">
          {state.resultSummary}
        </div>
      )}

      {inningsList.length === 0 ? (
        <div className="cp-card p-6 text-sm text-[var(--cp-text-muted)]">
          No innings started yet.
        </div>
      ) : (
        inningsList.map((inn) => {
          const batTeam = match.teams[inn.battingSide];
          const bowlTeam = match.teams[inn.bowlingSide];
          return (
            <div key={inn.inningsNumber} className="space-y-4">
              <div className="cp-card px-4 sm:px-5 py-3 flex items-center justify-between bg-[var(--cp-surface-2)]">
                <span className="font-bold text-[var(--cp-text)]">
                  {inn.isSuperOver ? 'Super Over' : `Innings ${inn.inningsNumber}`}: {batTeam.name}
                </span>
                <span className="font-mono font-bold text-lg tabular-nums text-[var(--cp-primary)]">
                  {inn.totalRuns}/{inn.totalWickets} ({inn.oversDisplay} ov)
                </span>
              </div>

              {/* Batting Table */}
              <div className="cp-card overflow-x-auto">
                <table className="w-full min-w-[520px] text-sm text-left">
                  <thead className="bg-[var(--cp-surface-2)] text-xs uppercase text-[var(--cp-text-muted)] border-b border-[var(--cp-border)]">
                    <tr>
                      <th className="px-4 py-2.5">Batter</th>
                      <th className="px-4 py-2.5">Dismissal</th>
                      <th className="px-4 py-2.5 text-right">R</th>
                      <th className="px-4 py-2.5 text-right">B</th>
                      <th className="px-4 py-2.5 text-right">4s</th>
                      <th className="px-4 py-2.5 text-right">6s</th>
                      <th className="px-4 py-2.5 text-right">SR</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--cp-border)]">
                    {inn.battingOrder.map((pid) => {
                      const b = inn.batters[pid];
                      return (
                        <tr key={pid}>
                          <td className="px-4 py-2.5 font-semibold">{b.name}</td>
                          <td className="px-4 py-2.5 text-xs text-[var(--cp-text-muted)]">
                            {b.dismissalText}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono font-bold tabular-nums">
                            {b.runs}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums">{b.balls}</td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums">{b.fours}</td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums">{b.sixes}</td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                            {b.strikeRate.toFixed(1)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <div className="px-4 py-2.5 bg-[var(--cp-surface-2)] border-t border-[var(--cp-border)] text-xs flex flex-wrap justify-between gap-2">
                  <span>
                    <strong>Extras:</strong> {inn.extras.total} (wd {inn.extras.wides}, nb{' '}
                    {inn.extras.noBalls}, b {inn.extras.byes}, lb {inn.extras.legByes}, p{' '}
                    {inn.extras.penalty})
                  </span>
                  <span>
                    <strong>CRR:</strong> {inn.currentRunRate.toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Double Trouble Over Breakdown */}
              {(inn.doubleTrouble ?? []).length > 0 && (
                <div className="cp-card p-4 space-y-2 text-xs">
                  <div className="font-bold uppercase tracking-wider text-[var(--cp-primary)] flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5" /> Double Trouble Over Breakdown
                  </div>
                  {(inn.doubleTrouble ?? []).map((dt) => (
                    <div
                      key={dt.nominationId}
                      className="p-3 rounded-lg bg-[var(--cp-surface-2)] border border-[var(--cp-border)] grid grid-cols-2 sm:grid-cols-4 gap-2"
                    >
                      <div>
                        <span className="text-[var(--cp-text-muted)] block">Over / Bowler</span>
                        <strong>
                          Over {dt.overNumber} ({dt.selectedBowlerName})
                        </strong>
                      </div>
                      <div>
                        <span className="text-[var(--cp-text-muted)] block">Raw / Target</span>
                        <strong className="font-mono">
                          {dt.rawRuns} / {dt.targetRuns} (
                          {dt.targetAchieved ? 'Achieved' : 'Missed'})
                        </strong>
                      </div>
                      <div>
                        <span className="text-[var(--cp-text-muted)] block">
                          Multiplier / Wkt Penalty
                        </span>
                        <strong className="font-mono">
                          {dt.multiplier}x ({dt.baseAdjustedRuns}) / -{dt.wicketPenalty} (
                          {dt.qualifyingWickets} wkt)
                        </strong>
                      </div>
                      <div>
                        <span className="text-[var(--cp-text-muted)] block">
                          Final Contribution
                        </span>
                        <strong className="font-mono text-[var(--cp-primary)]">
                          {dt.finalContribution} runs ({dt.scoreAdjustment >= 0 ? '+' : ''}
                          {dt.scoreAdjustment})
                        </strong>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Fall of Wickets */}
              {inn.fallOfWickets.length > 0 && (
                <div className="cp-card p-4 text-xs">
                  <div className="font-bold uppercase tracking-wider text-[var(--cp-text-muted)] mb-2">
                    Fall of Wickets
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {inn.fallOfWickets.map((f) => (
                      <span
                        key={f.wicketNumber}
                        className="px-2.5 py-1 rounded bg-[var(--cp-surface-2)] border border-[var(--cp-border)]"
                      >
                        <strong>
                          {f.runs}/{f.wicketNumber}
                        </strong>{' '}
                        ({f.dismissedPlayerName}, {f.oversDisplay} ov)
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Bowling Table */}
              <div className="cp-card overflow-x-auto">
                <table className="w-full min-w-[460px] text-sm text-left">
                  <thead className="bg-[var(--cp-surface-2)] text-xs uppercase text-[var(--cp-text-muted)] border-b border-[var(--cp-border)]">
                    <tr>
                      <th className="px-4 py-2.5">Bowler ({bowlTeam.shortName})</th>
                      <th className="px-4 py-2.5 text-right">O</th>
                      <th className="px-4 py-2.5 text-right">M</th>
                      <th className="px-4 py-2.5 text-right">R</th>
                      <th className="px-4 py-2.5 text-right">W</th>
                      <th className="px-4 py-2.5 text-right">Econ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--cp-border)]">
                    {inn.bowlingOrder.map((pid) => {
                      const bw = inn.bowlers[pid];
                      return (
                        <tr key={pid}>
                          <td className="px-4 py-2.5 font-semibold">{bw.name}</td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                            {bw.oversDisplay}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                            {bw.maidens}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                            {bw.runsConceded}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono font-bold tabular-nums">
                            {bw.wickets}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                            {bw.economy.toFixed(2)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
