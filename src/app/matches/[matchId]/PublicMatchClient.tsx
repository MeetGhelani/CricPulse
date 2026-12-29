'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Copy, Maximize2, FileText, Radio, Shield, Trash2, Zap } from 'lucide-react';
import { useLiveMatch } from '@/lib/hooks/useLiveMatch';
import type { MatchRecord, MatchState } from '@/types/cricket';
import { generateDeliveryCommentary } from '@/lib/scoring-engine/commentary';
import { DeleteConfirmDialog } from '@/components/ui/DeleteConfirmDialog';
import { deleteMatchLocal, getScoringTokenLocal } from '@/lib/offline/idb';
import { useAdminAuth } from '@/components/AdminAuthProvider';
import { CelebrationOverlay } from '@/components/CelebrationOverlay';

export function PublicMatchClient({
  matchId,
  initialMatch,
  initialState,
}: {
  matchId: string;
  initialMatch: MatchRecord | null;
  initialState: MatchState | null;
}) {
  const router = useRouter();
  const { isAdmin } = useAdminAuth();
  const { match, state, loading, error } = useLiveMatch(matchId, { initialMatch, initialState });
  const [copied, setCopied] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [savedToken, setSavedToken] = useState('');

  if (loading) {
    return <div className="p-8 text-sm text-[var(--cp-text-muted)]">Loading live scoreboard...</div>;
  }
  if (error || !match || !state) {
    return (
      <div className="p-8 cp-card text-center space-y-2">
        <div className="font-bold text-[var(--cp-danger)]">{error ?? 'Match not found'}</div>
        <Link href="/matches" className="text-sm text-[var(--cp-primary)] underline">
          Back to Matches
        </Link>
      </div>
    );
  }

  const inn = state.innings[state.currentInningsNumber];
  const battingTeam = inn ? match.teams[inn.battingSide] : match.teams.A;
  const bowlingTeam = inn ? match.teams[inn.bowlingSide] : match.teams.B;

  const striker = inn?.strikerId ? inn.batters[inn.strikerId] : null;
  const nonStriker = inn?.nonStrikerId ? inn.batters[inn.nonStrikerId] : null;
  const bowler = inn?.currentBowlerId ? inn.bowlers[inn.currentBowlerId] : null;
  const incomingBatter = inn?.incomingBatterId ? inn.batters[inn.incomingBatterId] : null;

  const playerMap = new Map(
    [...match.teams.A.players, ...match.teams.B.players].map((p) => [p.id, p.name])
  );

  const recentDeliveries = [...match.deliveries]
    .filter((d) => !d.isVoided)
    .sort((a, b) => b.sequenceNo - a.sequenceNo)
    .slice(0, 15);

  return (
    <div className="space-y-5">
      <CelebrationOverlay
        deliveries={match.deliveries}
        freeHitEnabled={match.config.bowling.freeHitOnNoBall}
      />
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-[var(--cp-text-muted)]">
            <span>{match.publicId}</span>
            <span>•</span>
            <span>{match.config.formatLabel || 'Custom'}</span>
            {state.status === 'live' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--cp-success)]/15 text-[var(--cp-success)] font-bold">
                <Radio className="w-3 h-3" /> LIVE
              </span>
            )}
            {inn?.isSuperOver && (
              <span className="inline-flex items-center px-2 py-0.5 rounded bg-[var(--cp-primary)] text-[var(--cp-primary-fg)] font-bold uppercase">
                SUPER OVER
              </span>
            )}
            {inn?.isFreeHit && (
              <span className="inline-flex items-center px-2 py-0.5 rounded bg-[var(--cp-warning)]/15 text-[var(--cp-warning)] font-bold uppercase">
                FREE HIT
              </span>
            )}
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-[var(--cp-text)] mt-0.5">{match.name}</h1>
        </div>

        <div className="flex flex-wrap gap-2 text-xs font-semibold">
          <button
            onClick={() => {
              navigator.clipboard.writeText(window.location.href);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface)] text-[var(--cp-text)]"
          >
            <Copy className="w-3.5 h-3.5" /> {copied ? 'Copied!' : 'Share'}
          </button>
          <Link
            href={`/matches/${match.publicId}/scorecard`}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface)] text-[var(--cp-text)]"
          >
            <FileText className="w-3.5 h-3.5" /> Scorecard
          </Link>
          <Link
            href={`/matches/${match.publicId}/fullscreen`}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface)] text-[var(--cp-text)]"
          >
            <Maximize2 className="w-3.5 h-3.5" /> TV Screen
          </Link>
          {isAdmin && (
            <>
              <Link
                href={`/matches/${match.publicId}/score`}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--cp-primary)] text-[var(--cp-primary-fg)]"
              >
                <Shield className="w-3.5 h-3.5" /> Scorer
              </Link>
              <button
                type="button"
                aria-label="Delete match"
                onClick={async () => {
                  const t =
                    (await getScoringTokenLocal(match.publicId).catch(() => null)) ??
                    (await getScoringTokenLocal(match.id).catch(() => null));
                  setSavedToken(t?.token ?? '');
                  setDeleteOpen(true);
                }}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--cp-danger)]/40 text-[var(--cp-danger)] bg-[var(--cp-surface)] hover:bg-[var(--cp-danger)]/10 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main Score Banner */}
      <div className="cp-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--cp-primary)]">
              {battingTeam.name} Batting • Innings {state.currentInningsNumber}
            </div>
            <div className="text-5xl sm:text-6xl font-black tabular-nums tracking-tight mt-1 text-[var(--cp-text)]">
              {inn ? `${inn.totalRuns}/${inn.totalWickets}` : '0/0'}
              <span className="text-lg sm:text-2xl font-semibold text-[var(--cp-text-muted)] ml-3">
                ({inn?.oversDisplay ?? '0.0'} / {match.config.oversPerInnings ?? '∞'} ov)
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-6 text-sm">
            <div>
              <div className="text-xs text-[var(--cp-text-muted)]">CRR</div>
              <div className="font-mono font-bold text-lg tabular-nums">
                {inn?.currentRunRate.toFixed(2) ?? '0.00'}
              </div>
            </div>
            {inn?.targetRuns !== null && inn?.targetRuns !== undefined && (
              <>
                <div>
                  <div className="text-xs text-[var(--cp-text-muted)]">Target</div>
                  <div className="font-mono font-bold text-lg tabular-nums text-[var(--cp-primary)]">
                    {inn.targetRuns}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[var(--cp-text-muted)]">Need</div>
                  <div className="font-mono font-bold text-lg tabular-nums">
                    {inn.requiredRuns} off {inn.ballsRemaining ?? '∞'}b
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {state.resultSummary && (
          <div className="p-3 rounded-lg bg-[var(--cp-success)]/12 border border-[var(--cp-success)]/30 text-[var(--cp-success)] font-bold text-sm">
            {state.resultSummary}
          </div>
        )}

        {(inn?.doubleTrouble ?? []).length > 0 && (
          <div className="space-y-2">
            {(inn?.doubleTrouble ?? []).map((dt) => (
              <div
                key={dt.nominationId}
                className="p-3 rounded-lg bg-[var(--cp-surface-2)] border border-[var(--cp-primary)]/40 text-xs space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[var(--cp-primary)] flex items-center gap-1.5 uppercase">
                    <Zap className="w-3.5 h-3.5" /> Double Trouble Over {dt.overNumber} •{' '}
                    {dt.status === 'completed'
                      ? dt.targetAchieved
                        ? 'Successful'
                        : 'Failed'
                      : dt.status.replace('_', ' ')}
                  </span>
                  <span className="font-mono font-bold text-[var(--cp-text)]">
                    Final: {dt.finalContribution} runs (Adj: {dt.scoreAdjustment >= 0 ? '+' : ''}
                    {dt.scoreAdjustment})
                  </span>
                </div>
                <div className="text-[var(--cp-text-muted)] font-mono">
                  Raw: {dt.rawRuns} • Target: {dt.targetRuns} • Multiplier: {dt.multiplier}x (Base{' '}
                  {dt.baseAdjustedRuns}) • Wkts: {dt.qualifyingWickets} • Penalty: -
                  {dt.wicketPenalty}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Recent Balls (Fixed label, horizontally scrollable balls) */}
        <div className="flex items-center gap-2 pt-3 border-t border-[var(--cp-border)]">
          <span className="text-xs uppercase tracking-wider text-[var(--cp-text-muted)] shrink-0">
            Recent
          </span>
          <div className="flex items-center gap-2 overflow-x-auto flex-1 min-w-0 py-0.5">
            {(inn?.recentBalls ?? []).map((b) => (
              <span
                key={b.deliveryId}
                className={`min-w-8 h-8 px-2 rounded-lg flex items-center justify-center font-mono text-xs font-bold shrink-0 ${
                  b.isWicket
                    ? 'bg-[var(--cp-danger)] text-white'
                    : b.isBoundary
                      ? 'bg-[var(--cp-primary)] text-[var(--cp-primary-fg)]'
                      : 'bg-[var(--cp-surface-2)] text-[var(--cp-text)] border border-[var(--cp-border)]'
                }`}
              >
                {b.label}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Current Batters & Bowler */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="cp-card p-4">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--cp-text-muted)]">
              Batters ({battingTeam.shortName})
            </div>
            {incomingBatter && (
              <span className="px-2 py-0.5 rounded bg-[var(--cp-success)]/15 text-[var(--cp-success)] text-[11px] font-bold">
                Coming Next: {incomingBatter.name}
              </span>
            )}
          </div>
          <div className="space-y-2 text-sm">
            {[striker, nonStriker].map((b, idx) =>
              b ? (
                <div key={b.playerId} className="flex items-center justify-between gap-2">
                  <span className="font-semibold inline-flex items-center gap-1.5 min-w-0">
                    <span className="truncate">
                      {b.name} {idx === 0 ? '*' : ''}
                    </span>
                    {inn?.incomingBatterId === b.playerId && (
                      <span className="px-1.5 py-0.5 rounded bg-[var(--cp-success)]/15 text-[var(--cp-success)] text-[10px] font-bold uppercase shrink-0">
                        Next
                      </span>
                    )}
                  </span>
                  <span className="font-mono tabular-nums">
                    <strong>{b.runs}</strong> ({b.balls}) • {b.fours}×4 {b.sixes}×6 • SR{' '}
                    {b.strikeRate}
                  </span>
                </div>
              ) : null
            )}
            {!striker && !nonStriker && (
              <div className="text-xs text-[var(--cp-text-muted)]">Waiting for batters...</div>
            )}
          </div>
        </div>

        <div className="cp-card p-4">
          <div className="text-xs font-bold uppercase tracking-wider text-[var(--cp-text-muted)] mb-3">
            Current Bowler ({bowlingTeam.shortName})
          </div>
          {bowler ? (
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold">{bowler.name}</span>
              <span className="font-mono tabular-nums">
                {bowler.oversDisplay}-{bowler.maidens}-{bowler.runsConceded}-
                <strong>{bowler.wickets}</strong> • Econ {bowler.economy}
              </span>
            </div>
          ) : (
            <div className="text-xs text-[var(--cp-text-muted)]">Waiting for bowler...</div>
          )}
        </div>
      </div>

      {/* Ball-by-Ball Commentary */}
      <div className="cp-card p-5 space-y-3">
        <h2 className="font-bold text-sm uppercase tracking-wider text-[var(--cp-text)]">
          Live Commentary
        </h2>
        <div className="divide-y divide-[var(--cp-border)] text-sm">
          {recentDeliveries.length === 0 ? (
            <div className="py-4 text-xs text-[var(--cp-text-muted)]">No deliveries bowled yet.</div>
          ) : (
            recentDeliveries.map((d) => (
              <div key={d.id} className="py-2.5 flex items-start gap-3">
                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-[var(--cp-surface-2)] text-[var(--cp-text)] shrink-0">
                  #{d.sequenceNo}
                </span>
                <span>
                  {generateDeliveryCommentary(d, {
                    striker: playerMap.get(d.strikerId) ?? 'Batter',
                    bowler: playerMap.get(d.bowlerId) ?? 'Bowler',
                    fielder: d.wicket?.fielderId ? playerMap.get(d.wicket.fielderId) : undefined,
                    dismissed: d.wicket?.dismissedPlayerId
                      ? playerMap.get(d.wicket.dismissedPlayerId)
                      : undefined,
                  })}
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      <DeleteConfirmDialog
        open={deleteOpen}
        entityType="Match"
        itemName={match.name}
        requireToken={!isAdmin}
        initialToken={savedToken}
        onClose={() => setDeleteOpen(false)}
        onConfirm={async (tok) => {
          const res = await fetch(`/api/matches/${encodeURIComponent(match.publicId)}`, {
            method: 'DELETE',
            headers: {
              ...(tok ? { 'x-scoring-token': tok } : {}),
            },
          });
          if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            throw new Error(data.error || 'Unauthorized or failed to delete match');
          }
          await deleteMatchLocal(match.id, match.publicId).catch(() => {});
          router.push('/matches');
        }}
      />
    </div>
  );
}
