'use client';

import React, { use } from 'react';
import Link from 'next/link';
import { Minimize2, Radio } from 'lucide-react';
import { useLiveMatch } from '@/lib/hooks/useLiveMatch';

export default function FullscreenScoreboardPage({
  params,
}: {
  params: Promise<{ matchId: string }>;
}) {
  const { matchId } = use(params);
  const { match, state, loading } = useLiveMatch(matchId);

  if (loading || !match || !state) {
    return (
      <div className="min-h-screen bg-[var(--cp-bg)] text-[var(--cp-text)] flex items-center justify-center text-lg">
        Loading TV Scoreboard...
      </div>
    );
  }

  const inn = state.innings[state.currentInningsNumber];
  const battingTeam = inn ? match.teams[inn.battingSide] : match.teams.A;
  const bowlingTeam = inn ? match.teams[inn.bowlingSide] : match.teams.B;
  const striker = inn?.strikerId ? inn.batters[inn.strikerId] : null;
  const nonStriker = inn?.nonStrikerId ? inn.batters[inn.nonStrikerId] : null;
  const bowler = inn?.currentBowlerId ? inn.bowlers[inn.currentBowlerId] : null;

  return (
    <div className="min-h-screen bg-[var(--cp-bg)] text-[var(--cp-text)] p-5 sm:p-10 flex flex-col justify-between">
      <div className="flex items-center justify-between border-b border-[var(--cp-border)] pb-4">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="px-3 py-1 rounded bg-[var(--cp-primary)] text-[var(--cp-primary-fg)] font-black text-xs sm:text-sm uppercase">
            {match.config.formatLabel || 'LIVE CRICKET'}
          </span>
          <span className="text-lg sm:text-2xl font-bold tracking-tight">{match.name}</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-[var(--cp-success)] font-bold text-xs sm:text-sm uppercase">
            <Radio className="w-4 h-4" /> {state.status}
          </span>
          <Link
            href={`/matches/${match.publicId}`}
            aria-label="Exit Fullscreen"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg bg-[var(--cp-surface)] border border-[var(--cp-border)]"
          >
            <Minimize2 className="w-5 h-5" />
          </Link>
        </div>
      </div>

      <div className="my-auto py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-3">
          <div className="text-xl sm:text-3xl font-bold text-[var(--cp-primary)] uppercase tracking-wide">
            {battingTeam.name} ({battingTeam.shortName})
          </div>
          <div className="text-6xl sm:text-8xl lg:text-9xl font-black tabular-nums tracking-tighter leading-none">
            {inn ? `${inn.totalRuns}/${inn.totalWickets}` : '0/0'}
          </div>
          <div className="text-xl sm:text-3xl font-mono text-[var(--cp-text-muted)] tabular-nums">
            Overs: {inn?.oversDisplay ?? '0.0'} / {match.config.oversPerInnings ?? '∞'} • CRR:{' '}
            {inn?.currentRunRate.toFixed(2) ?? '0.00'}
          </div>
          {inn?.targetRuns !== null && inn?.targetRuns !== undefined && (
            <div className="text-xl sm:text-2xl font-bold text-[var(--cp-success)] tabular-nums">
              Target {inn.targetRuns} • Need {inn.requiredRuns} off {inn.ballsRemaining ?? '∞'} balls
            </div>
          )}
          {state.resultSummary && (
            <div className="text-2xl sm:text-3xl font-black text-[var(--cp-success)]">
              {state.resultSummary}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-4 cp-card p-6">
          <div className="space-y-3">
            <div className="text-xs uppercase tracking-widest text-[var(--cp-text-muted)]">
              On Crease
            </div>
            {[striker, nonStriker].map((b, i) =>
              b ? (
                <div key={b.playerId} className="flex items-center justify-between text-lg sm:text-xl">
                  <span className="font-bold">
                    {b.name} {i === 0 ? '*' : ''}
                  </span>
                  <span className="font-mono font-bold tabular-nums text-[var(--cp-primary)]">
                    {b.runs}{' '}
                    <span className="text-sm text-[var(--cp-text-muted)]">({b.balls})</span>
                  </span>
                </div>
              ) : null
            )}
          </div>

          <div className="pt-4 border-t border-[var(--cp-border)] space-y-2">
            <div className="text-xs uppercase tracking-widest text-[var(--cp-text-muted)]">
              Bowling ({bowlingTeam.shortName})
            </div>
            {bowler ? (
              <div className="flex items-center justify-between text-lg sm:text-xl">
                <span className="font-bold">{bowler.name}</span>
                <span className="font-mono tabular-nums">
                  {bowler.wickets}-{bowler.runsConceded}{' '}
                  <span className="text-sm text-[var(--cp-text-muted)]">
                    ({bowler.oversDisplay})
                  </span>
                </span>
              </div>
            ) : (
              <div className="text-[var(--cp-text-muted)] text-sm">—</div>
            )}
          </div>
        </div>
      </div>

      <div className="border-t border-[var(--cp-border)] pt-5 flex items-center gap-3 overflow-x-auto">
        <span className="text-xs sm:text-sm uppercase tracking-widest text-[var(--cp-text-muted)] mr-2 shrink-0">
          Recent
        </span>
        {(inn?.recentBalls ?? []).slice(-12).map((b) => (
          <span
            key={b.deliveryId}
            className={`min-w-11 h-11 px-3 rounded-lg flex items-center justify-center font-mono text-base font-black shrink-0 ${
              b.isWicket
                ? 'bg-[var(--cp-danger)] text-white'
                : b.isBoundary
                  ? 'bg-[var(--cp-primary)] text-[var(--cp-primary-fg)]'
                  : 'bg-[var(--cp-surface)] text-[var(--cp-text)] border border-[var(--cp-border)]'
            }`}
          >
            {b.label}
          </span>
        ))}
      </div>
    </div>
  );
}
