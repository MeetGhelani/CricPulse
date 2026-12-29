import React, { Suspense } from 'react';
import { listMatches } from '@/lib/server/store';
import { recomputeMatchState } from '@/lib/scoring-engine/engine';

async function StatsContent() {
  const matches = await listMatches();
  const batterTotals = new Map<
    string,
    { name: string; runs: number; balls: number; fours: number; sixes: number }
  >();
  const bowlerTotals = new Map<
    string,
    { name: string; wickets: number; runs: number; balls: number }
  >();

  for (const m of matches) {
    const state = m.snapshotState ?? recomputeMatchState(m);
    for (const inn of Object.values(state.innings)) {
      for (const b of Object.values(inn.batters)) {
        const cur = batterTotals.get(b.name) ?? {
          name: b.name,
          runs: 0,
          balls: 0,
          fours: 0,
          sixes: 0,
        };
        cur.runs += b.runs;
        cur.balls += b.balls;
        cur.fours += b.fours;
        cur.sixes += b.sixes;
        batterTotals.set(b.name, cur);
      }
      for (const bw of Object.values(inn.bowlers)) {
        const cur = bowlerTotals.get(bw.name) ?? { name: bw.name, wickets: 0, runs: 0, balls: 0 };
        cur.wickets += bw.wickets;
        cur.runs += bw.runsConceded;
        cur.balls += bw.legalBalls;
        bowlerTotals.set(bw.name, cur);
      }
    }
  }

  const topBatters = [...batterTotals.values()].sort((a, b) => b.runs - a.runs).slice(0, 10);
  const topBowlers = [...bowlerTotals.values()].sort((a, b) => b.wickets - a.wickets).slice(0, 10);

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--cp-border)] pb-4">
        <h1 className="text-xl sm:text-2xl font-bold text-[var(--cp-text)]">
          Statistics & Leaderboards
        </h1>
        <p className="text-sm text-[var(--cp-text-muted)]">
          Aggregated batting and bowling leaders across recorded matches.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="cp-card overflow-x-auto">
          <div className="px-4 py-3 bg-[var(--cp-surface-2)] border-b border-[var(--cp-border)] font-bold text-sm">
            Top Run Scorers
          </div>
          <table className="w-full min-w-[360px] text-sm text-left">
            <thead className="bg-[var(--cp-surface-2)] text-xs uppercase text-[var(--cp-text-muted)] border-b border-[var(--cp-border)]">
              <tr>
                <th className="px-4 py-2.5">Batter</th>
                <th className="px-4 py-2.5 text-right">Runs</th>
                <th className="px-4 py-2.5 text-right">Balls</th>
                <th className="px-4 py-2.5 text-right">4s / 6s</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--cp-border)]">
              {topBatters.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-[var(--cp-text-muted)] text-xs">
                    Score a match to see batting statistics.
                  </td>
                </tr>
              ) : (
                topBatters.map((b) => (
                  <tr key={b.name}>
                    <td className="px-4 py-2.5 font-semibold">{b.name}</td>
                    <td className="px-4 py-2.5 text-right font-mono font-bold tabular-nums">
                      {b.runs}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">{b.balls}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                      {b.fours} / {b.sixes}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="cp-card overflow-x-auto">
          <div className="px-4 py-3 bg-[var(--cp-surface-2)] border-b border-[var(--cp-border)] font-bold text-sm">
            Top Wicket Takers
          </div>
          <table className="w-full min-w-[360px] text-sm text-left">
            <thead className="bg-[var(--cp-surface-2)] text-xs uppercase text-[var(--cp-text-muted)] border-b border-[var(--cp-border)]">
              <tr>
                <th className="px-4 py-2.5">Bowler</th>
                <th className="px-4 py-2.5 text-right">Wickets</th>
                <th className="px-4 py-2.5 text-right">Runs</th>
                <th className="px-4 py-2.5 text-right">Balls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--cp-border)]">
              {topBowlers.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-[var(--cp-text-muted)] text-xs">
                    Score a match to see bowling statistics.
                  </td>
                </tr>
              ) : (
                topBowlers.map((bw) => (
                  <tr key={bw.name}>
                    <td className="px-4 py-2.5 font-semibold">{bw.name}</td>
                    <td className="px-4 py-2.5 text-right font-mono font-bold tabular-nums">
                      {bw.wickets}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">{bw.runs}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">{bw.balls}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function StatsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-sm text-[var(--cp-text-muted)]">Loading statistics...</div>
      }
    >
      <StatsContent />
    </Suspense>
  );
}
