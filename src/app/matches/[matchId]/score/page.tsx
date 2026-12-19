'use client';

import React, { Suspense, use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowLeftRight,
  KeyRound,
  RotateCcw,
  ShieldAlert,
  Zap,
} from 'lucide-react';
import type {
  DeliveryEvent,
  DismissalType,
  DoubleTroubleNomination,
  ExtraType,
} from '@/types/cricket';
import { validateDoubleTroubleNomination } from '@/lib/scoring-engine/double-trouble';
import { useLiveMatch } from '@/lib/hooks/useLiveMatch';
import {
  getInningsSides,
  recomputeMatchState,
  validateBowlerSelection,
} from '@/lib/scoring-engine/engine';
import {
  enqueuePendingEvent,
  getOrCreateDeviceId,
  getPendingEvents,
  getScoringTokenLocal,
  saveMatchLocal,
  saveScoringTokenLocal,
} from '@/lib/offline/idb';
import { flushPendingEvents } from '@/lib/offline/sync-manager';
import { SyncStatusBadge } from '@/components/ui/SyncStatusBadge';
import { ThemeSwitcher } from '@/components/ThemeSwitcher';
import { ResponsiveDialog } from '@/components/ui/ResponsiveDialog';
import { Button } from '@/components/ui/Button';

function ScorerContent({ matchId }: { matchId: string }) {
  const searchParams = useSearchParams();
  const tokenParam = searchParams.get('token');

  const { match, state, loading, error, setMatch, setState, refresh } = useLiveMatch(matchId);

  const [tokenInput, setTokenInput] = useState<string>('');
  const [authorized, setAuthorized] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string>('');

  const [strikerId, setStrikerId] = useState<string>('');
  const [nonStrikerId, setNonStrikerId] = useState<string>('');
  const [bowlerId, setBowlerId] = useState<string>('');
  const [activeInnings, setActiveInnings] = useState<number>(1);

  const [online, setOnline] = useState<boolean>(true);
  const [syncing, setSyncing] = useState<boolean>(false);
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [bowlerWarning, setBowlerWarning] = useState<string>('');
  const [feedback, setFeedback] = useState<string>('');

  // Dialogs
  const [showWicketModal, setShowWicketModal] = useState(false);
  const [showUndoConfirm, setShowUndoConfirm] = useState(false);
  const [dismissalType, setDismissalType] = useState<DismissalType>('bowled');
  const [dismissedPlayerId, setDismissedPlayerId] = useState<string>('');
  const [fielderId, setFielderId] = useState<string>('');
  const [incomingBatterId, setIncomingBatterId] = useState<string>('');
  const [wicketRuns, setWicketRuns] = useState<number>(0);

  const [pendingExtra, setPendingExtra] = useState<ExtraType | null>(null);
  const [extraRunsInput, setExtraRunsInput] = useState<number>(1);

  // Double Trouble Over nomination dialog
  const [showDtModal, setShowDtModal] = useState(false);
  const [dtOverInput, setDtOverInput] = useState<number>(6);
  const [dtBowlerInput, setDtBowlerInput] = useState<string>('');
  const [dtError, setDtError] = useState<string>('');

  const deviceId = typeof window !== 'undefined' ? getOrCreateDeviceId() : 'server';

  useEffect(() => {
    const initAuth = async () => {
      if (tokenParam) {
        await saveScoringTokenLocal(matchId, tokenParam, deviceId).catch(() => {});
        setAuthorized(true);
        return;
      }
      const saved = await getScoringTokenLocal(matchId).catch(() => null);
      if (saved?.token) {
        setAuthorized(true);
      }
    };
    initAuth();
  }, [matchId, tokenParam, deviceId]);

  useEffect(() => {
    setOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
    const onOn = () => {
      setOnline(true);
      setSyncing(true);
      flushPendingEvents(match?.id).then((r) => {
        setPendingCount(r.remainingCount);
        setSyncing(false);
        refresh();
      });
    };
    const onOff = () => setOnline(false);
    window.addEventListener('online', onOn);
    window.addEventListener('offline', onOff);
    return () => {
      window.removeEventListener('online', onOn);
      window.removeEventListener('offline', onOff);
    };
  }, [match?.id, refresh]);

  useEffect(() => {
    if (!match || !state) return;
    const innNum = state.currentInningsNumber;
    setActiveInnings(innNum);
    const inn = state.innings[innNum];
    const { battingSide, bowlingSide } = getInningsSides(
      innNum,
      match.tossWinnerSide ?? 'A',
      match.tossDecision ?? 'bat'
    );
    const batPlayers = match.teams[battingSide].players;
    const bowlPlayers = match.teams[bowlingSide].players;

    if (inn?.strikerId) setStrikerId(inn.strikerId);
    else if (!strikerId && batPlayers[0]) setStrikerId(batPlayers[0].id);

    if (inn?.nonStrikerId) setNonStrikerId(inn.nonStrikerId);
    else if (!nonStrikerId && batPlayers[1]) setNonStrikerId(batPlayers[1].id);

    if (inn?.currentBowlerId && !inn.needsNewBowler) setBowlerId(inn.currentBowlerId);
    else if (!bowlerId && bowlPlayers[0]) setBowlerId(bowlPlayers[0].id);

    getPendingEvents(match.id)
      .then((evs) => setPendingCount(evs.length))
      .catch(() => {});
  }, [match, state, strikerId, nonStrikerId, bowlerId]);

  const handleVerifyToken = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const res = await fetch(`/api/matches/${encodeURIComponent(matchId)}/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'verify', token: tokenInput.trim(), deviceId }),
    });
    const data = await res.json();
    if (!res.ok || !data.authorized) {
      setAuthError(data.error || 'Invalid scoring token');
      return;
    }
    await saveScoringTokenLocal(matchId, tokenInput.trim(), deviceId);
    if (match) await saveScoringTokenLocal(match.id, tokenInput.trim(), deviceId);
    setAuthorized(true);
  };

  const commitDelivery = useCallback(
    async (partial: Partial<DeliveryEvent>, label?: string) => {
      if (!match || !state || !strikerId || !bowlerId) return;

      const innState = state.innings[activeInnings];
      if (innState) {
        const check = validateBowlerSelection(innState, bowlerId, match.config);
        setBowlerWarning(check.valid ? '' : check.reason ?? 'Bowler restriction');
      }

      const nextSeq = state.lastSequenceNo + 1;
      const id = `del-${crypto.randomUUID()}`;
      const idempotencyKey = `${deviceId}-${nextSeq}-${crypto.randomUUID().slice(0, 8)}`;

      const delivery: DeliveryEvent = {
        id,
        idempotencyKey,
        matchId: match.id,
        inningsNumber: activeInnings,
        sequenceNo: nextSeq,
        strikerId,
        nonStrikerId: nonStrikerId || strikerId,
        bowlerId,
        runsOffBat: 0,
        extraType: null,
        extraRuns: 0,
        clientTimestamp: new Date().toISOString(),
        ...partial,
      };

      const updatedMatch = {
        ...match,
        deliveries: [...match.deliveries, delivery],
        updatedAt: new Date().toISOString(),
      };
      const nextState = recomputeMatchState(updatedMatch);
      updatedMatch.status = nextState.status;
      updatedMatch.currentInnings = nextState.currentInningsNumber;
      updatedMatch.resultSummary = nextState.resultSummary ?? undefined;

      setMatch(updatedMatch);
      setState(nextState);
      if (label) {
        setFeedback(label);
        setTimeout(() => setFeedback(''), 1400);
      }

      const nextInn = nextState.innings[activeInnings];
      if (nextInn?.strikerId) setStrikerId(nextInn.strikerId);
      if (nextInn?.nonStrikerId) setNonStrikerId(nextInn.nonStrikerId);

      await saveMatchLocal(updatedMatch);
      await enqueuePendingEvent({
        id: idempotencyKey,
        matchId: match.id,
        publicId: match.publicId,
        action: 'record_delivery',
        payload: delivery,
        sequenceNo: nextSeq,
        idempotencyKey,
        status: 'pending',
        retryCount: 0,
        createdAt: new Date().toISOString(),
      });

      const pending = await getPendingEvents(match.id);
      setPendingCount(pending.length);

      if (navigator.onLine) {
        setSyncing(true);
        const res = await flushPendingEvents(match.id);
        setPendingCount(res.remainingCount);
        setSyncing(false);
      }
    },
    [match, state, strikerId, nonStrikerId, bowlerId, activeInnings, deviceId, setMatch, setState]
  );

  const handleUndoLast = useCallback(async () => {
    if (!match || !state) return;
    const active = match.deliveries
      .filter((d) => d.inningsNumber === activeInnings && !d.isVoided)
      .sort((a, b) => b.sequenceNo - a.sequenceNo);
    const last = active[0];
    if (!last) return;

    const updatedMatch = {
      ...match,
      deliveries: match.deliveries.map((d) =>
        d.id === last.id ? { ...d, isVoided: true, correctionReason: 'Undo by scorer' } : d
      ),
      updatedAt: new Date().toISOString(),
    };
    const nextState = recomputeMatchState(updatedMatch);
    setMatch(updatedMatch);
    setState(nextState);
    setShowUndoConfirm(false);

    const idem = `void-${last.id}-${Date.now()}`;
    await saveMatchLocal(updatedMatch);
    await enqueuePendingEvent({
      id: idem,
      matchId: match.id,
      publicId: match.publicId,
      action: 'void_delivery',
      payload: { deliveryId: last.id, reason: 'Undo by scorer' },
      sequenceNo: state.lastSequenceNo + 1,
      idempotencyKey: idem,
      status: 'pending',
      retryCount: 0,
      createdAt: new Date().toISOString(),
    });
    if (navigator.onLine) {
      setSyncing(true);
      const res = await flushPendingEvents(match.id);
      setPendingCount(res.remainingCount);
      setSyncing(false);
    }
  }, [match, state, activeInnings, setMatch, setState]);

  useEffect(() => {
    if (!authorized || showWicketModal || pendingExtra || showUndoConfirm) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (['0', '1', '2', '3', '5'].includes(e.key)) {
        commitDelivery({ runsOffBat: Number(e.key) }, `${e.key} run(s)`);
      } else if (e.key === '4') {
        commitDelivery(
          { runsOffBat: match?.config.extras.boundaryFourRuns ?? 4, isBoundaryFour: true },
          'FOUR!'
        );
      } else if (e.key === '6') {
        commitDelivery(
          { runsOffBat: match?.config.extras.boundarySixRuns ?? 6, isBoundarySix: true },
          'SIX!'
        );
      } else if (e.key.toLowerCase() === 'w') {
        setDismissedPlayerId(strikerId);
        setShowWicketModal(true);
      } else if (e.key.toLowerCase() === 'u') {
        setShowUndoConfirm(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    authorized,
    showWicketModal,
    pendingExtra,
    showUndoConfirm,
    commitDelivery,
    match?.config,
    strikerId,
  ]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--cp-bg)] text-[var(--cp-text)] flex items-center justify-center text-sm">
        Loading scoring console...
      </div>
    );
  }

  if (error || !match || !state) {
    return (
      <div className="min-h-screen bg-[var(--cp-bg)] text-[var(--cp-text)] flex flex-col items-center justify-center gap-3 p-4">
        <div className="text-[var(--cp-danger)] font-bold">{error ?? 'Match not found'}</div>
        <Link href="/matches" className="text-sm text-[var(--cp-primary)] underline">
          Back to Matches
        </Link>
      </div>
    );
  }

  if (!authorized) {
    return (
      <div className="min-h-screen bg-[var(--cp-bg)] text-[var(--cp-text)] flex items-center justify-center p-4">
        <form onSubmit={handleVerifyToken} className="w-full max-w-md cp-card p-6 space-y-4">
          <div className="flex items-center gap-2 text-[var(--cp-primary)]">
            <KeyRound className="w-5 h-5" />
            <h1 className="font-bold text-lg text-[var(--cp-text)]">Scorer Authorization</h1>
          </div>
          <p className="text-xs text-[var(--cp-text-muted)]">
            Public spectators can view <span className="font-mono">{match.publicId}</span> in
            read-only mode. Enter the private scoring token to record deliveries.
          </p>
          <input
            type="password"
            value={tokenInput}
            onChange={(e) => setTokenInput(e.target.value)}
            placeholder="cp_score_..."
            required
            className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-[var(--cp-surface-2)] border border-[var(--cp-border)] text-[var(--cp-text)] font-mono text-sm"
          />
          {authError && (
            <div className="text-xs text-[var(--cp-danger)] font-semibold">{authError}</div>
          )}
          <div className="flex gap-2">
            <Button type="submit" className="flex-1">
              Unlock Scoring
            </Button>
            <Link
              href={`/matches/${match.publicId}`}
              className="min-h-[44px] px-4 py-2 rounded-lg border border-[var(--cp-border)] text-sm font-semibold inline-flex items-center"
            >
              Public View
            </Link>
          </div>
        </form>
      </div>
    );
  }

  const inn = state.innings[activeInnings];
  const { battingSide, bowlingSide } = getInningsSides(
    activeInnings,
    match.tossWinnerSide ?? 'A',
    match.tossDecision ?? 'bat'
  );
  const battingTeam = match.teams[battingSide];
  const bowlingTeam = match.teams[bowlingSide];
  const availableBatters = battingTeam.players.filter(
    (p) => !inn?.batters[p.id]?.isOut && p.id !== strikerId && p.id !== nonStrikerId
  );

  const dtConfig = match.config.doubleTrouble;
  const currentOverNumber =
    Math.floor((inn?.legalBalls ?? 0) / Math.max(1, match.config.ballsPerOver)) + 1;
  const activeDtOver = (inn?.doubleTrouble ?? []).find((d) => d.overNumber === currentOverNumber);
  const nextScheduledDtOver = (inn?.doubleTrouble ?? []).find(
    (d) => d.status === 'scheduled' || d.status === 'in_progress'
  );
  const canNominateDt =
    Boolean(dtConfig?.enabled) &&
    (inn?.doubleTrouble?.length ?? 0) < (dtConfig?.oversPerInnings ?? 1) &&
    !inn?.isCompleted;

  const handleNominateDoubleTrouble = async () => {
    if (!dtConfig?.enabled || !match || !state) return;
    setDtError('');

    const existing = match.doubleTroubleNominations ?? [];
    const check = validateDoubleTroubleNomination(
      {
        inningsNumber: activeInnings,
        overNumber: dtOverInput,
        selectedBowlerId: dtBowlerInput,
      },
      existing,
      match.config,
      inn?.legalBalls ?? 0
    );
    if (!check.valid) {
      setDtError(check.reason ?? 'Invalid nomination');
      return;
    }

    if (inn) {
      const bowlerCheck = validateBowlerSelection(inn, dtBowlerInput, match.config);
      if (!bowlerCheck.valid) {
        setDtError(bowlerCheck.reason ?? 'Bowler is not eligible');
        return;
      }
    }

    const idempotencyKey = `dt-${deviceId}-${activeInnings}-${dtOverInput}-${Date.now()}`;
    const nomination: DoubleTroubleNomination = {
      id: `dtn-${crypto.randomUUID()}`,
      idempotencyKey,
      matchId: match.id,
      inningsNumber: activeInnings,
      overNumber: dtOverInput,
      battingSide,
      bowlingSide,
      selectedBowlerId: dtBowlerInput,
      bowlerSelectionAuthority: dtConfig.bowlerSelectionAuthority,
      nominatedAt: new Date().toISOString(),
      deviceId,
      configSnapshot: dtConfig,
    };

    const updatedMatch = {
      ...match,
      doubleTroubleNominations: [...existing, nomination],
      updatedAt: new Date().toISOString(),
    };
    const nextState = recomputeMatchState(updatedMatch);
    setMatch(updatedMatch);
    setState(nextState);
    if (dtOverInput === currentOverNumber) {
      setBowlerId(dtBowlerInput);
    }
    setShowDtModal(false);

    await saveMatchLocal(updatedMatch);
    await enqueuePendingEvent({
      id: idempotencyKey,
      matchId: match.id,
      publicId: match.publicId,
      action: 'nominate_double_trouble',
      payload: nomination,
      sequenceNo: state.lastSequenceNo + 1,
      idempotencyKey,
      status: 'pending',
      retryCount: 0,
      createdAt: new Date().toISOString(),
    });

    const pending = await getPendingEvents(match.id);
    setPendingCount(pending.length);

    if (navigator.onLine) {
      setSyncing(true);
      const res = await flushPendingEvents(match.id);
      setPendingCount(res.remainingCount);
      setSyncing(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--cp-bg)] text-[var(--cp-text)] flex flex-col">
      {/* Compact Match Header */}
      <header className="px-3 sm:px-6 py-2.5 bg-[var(--cp-surface)] border-b border-[var(--cp-border)] flex items-center justify-between gap-2 sticky top-0 z-20">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href={`/matches/${match.publicId}`}
            aria-label="Back to match page"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)] text-[var(--cp-text)] shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="min-w-0">
            <div className="font-bold text-sm truncate">{match.name}</div>
            <div className="text-[11px] text-[var(--cp-text-muted)] truncate">
              Inn {activeInnings} • {battingTeam.shortName} vs {bowlingTeam.shortName}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <SyncStatusBadge
            online={online}
            syncing={syncing}
            pendingCount={pendingCount}
            compact
            onSyncClick={() =>
              flushPendingEvents(match.id).then((r) => setPendingCount(r.remainingCount))
            }
          />
          <ThemeSwitcher compact />
        </div>
      </header>

      {/* Main Responsive Scoring Workspace */}
      <div className="flex-1 max-w-6xl w-full mx-auto p-3 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Column (Score, Batters, Bowler, Recent Balls) */}
        <div className="lg:col-span-7 space-y-3">
          {/* Score Panel */}
          <div className="cp-card p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--cp-primary)]">
                {battingTeam.name} Batting
              </span>
              <div className="flex items-center gap-2">
                {inn?.isFreeHit && (
                  <span className="px-2 py-0.5 rounded bg-[var(--cp-warning)]/15 text-[var(--cp-warning)] text-[11px] font-bold uppercase">
                    Free Hit
                  </span>
                )}
                {feedback && (
                  <span className="px-2 py-0.5 rounded bg-[var(--cp-success)]/15 text-[var(--cp-success)] text-[11px] font-bold">
                    {feedback}
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div className="text-5xl sm:text-6xl font-black tabular-nums tracking-tight leading-none">
                {inn ? `${inn.totalRuns}/${inn.totalWickets}` : '0/0'}
                <span className="text-lg sm:text-2xl font-semibold text-[var(--cp-text-muted)] ml-2.5">
                  ({inn?.oversDisplay ?? '0.0'} / {match.config.oversPerInnings ?? '∞'})
                </span>
              </div>

              <div className="flex gap-4 text-xs font-mono">
                <div>
                  <span className="text-[var(--cp-text-muted)] block">CRR</span>
                  <span className="text-base font-bold">{inn?.currentRunRate.toFixed(2) ?? '0.00'}</span>
                </div>
                {inn?.targetRuns !== null && inn?.targetRuns !== undefined && (
                  <div>
                    <span className="text-[var(--cp-text-muted)] block">Target</span>
                    <span className="text-base font-bold text-[var(--cp-primary)]">
                      {inn.targetRuns}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {inn?.isCompleted && activeInnings < match.config.inningsPerTeam * 2 && (
              <div className="p-3 rounded-lg bg-[var(--cp-success)]/10 border border-[var(--cp-success)]/30 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--cp-success)]">
                  Innings {activeInnings} complete ({inn.closureReason}).
                </span>
                <Button
                  size="sm"
                  onClick={() => {
                    const nextInnNum = activeInnings + 1;
                    const sides = getInningsSides(
                      nextInnNum,
                      match.tossWinnerSide ?? 'A',
                      match.tossDecision ?? 'bat'
                    );
                    setActiveInnings(nextInnNum);
                    setStrikerId(match.teams[sides.battingSide].players[0]?.id ?? '');
                    setNonStrikerId(match.teams[sides.battingSide].players[1]?.id ?? '');
                    setBowlerId(match.teams[sides.bowlingSide].players[0]?.id ?? '');
                  }}
                >
                  Start Innings {activeInnings + 1}
                </Button>
              </div>
            )}

            {/* Double Trouble Over Compact Status Panel (only when enabled) */}
            {dtConfig?.enabled && (
              <div className="p-3 rounded-lg bg-[var(--cp-surface-2)] border border-[var(--cp-primary)]/40 flex flex-wrap items-center justify-between gap-2 text-xs">
                {activeDtOver ? (
                  <div className="space-y-0.5">
                    <div className="font-bold text-[var(--cp-primary)] flex items-center gap-1.5 uppercase">
                      <Zap className="w-3.5 h-3.5" /> Double Trouble Over {activeDtOver.overNumber} (
                      {activeDtOver.status.replace('_', ' ')})
                    </div>
                    <div className="text-[var(--cp-text-muted)] font-mono">
                      Target: {activeDtOver.targetRuns} • Raw: {activeDtOver.rawRuns} • Wkts:{' '}
                      {activeDtOver.qualifyingWickets} • Penalty: -{activeDtOver.wicketPenalty} •
                      Bowler: {activeDtOver.selectedBowlerName}
                    </div>
                  </div>
                ) : nextScheduledDtOver ? (
                  <div className="flex items-center gap-2">
                    <Zap className="w-3.5 h-3.5 text-[var(--cp-primary)]" />
                    <span>
                      <strong>Double Trouble Over {nextScheduledDtOver.overNumber}</strong>{' '}
                      scheduled • Bowler: {nextScheduledDtOver.selectedBowlerName} (Target:{' '}
                      {nextScheduledDtOver.targetRuns})
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-[var(--cp-text-muted)]">
                    <Zap className="w-3.5 h-3.5 text-[var(--cp-primary)]" />
                    <span>
                      Double Trouble available (Overs {dtConfig.eligibleOverStart}–
                      {dtConfig.eligibleOverEnd}, Target {dtConfig.targetRuns})
                    </span>
                  </div>
                )}

                {canNominateDt && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setDtOverInput(
                        Math.max(dtConfig.eligibleOverStart, currentOverNumber)
                      );
                      setDtBowlerInput(bowlerId || bowlingTeam.players[0]?.id || '');
                      setDtError('');
                      setShowDtModal(true);
                    }}
                  >
                    <Zap className="w-3.5 h-3.5 text-[var(--cp-primary)]" />
                    Nominate Over
                  </Button>
                )}
              </div>
            )}
          </div>

          {/* Batters & Bowler Compact Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="cp-card p-3 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase text-[var(--cp-primary)]">
                <span>Striker *</span>
                <span className="font-mono tabular-nums">
                  {inn?.batters[strikerId]?.runs ?? 0} ({inn?.batters[strikerId]?.balls ?? 0})
                </span>
              </div>
              <select
                aria-label="Striker"
                value={strikerId}
                onChange={(e) => setStrikerId(e.target.value)}
                className="w-full min-h-[40px] px-2.5 py-1.5 rounded-lg bg-[var(--cp-surface-2)] border border-[var(--cp-border)] text-sm"
              >
                {battingTeam.players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="cp-card p-3 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase text-[var(--cp-text-muted)]">
                <span>Non-Striker</span>
                <button
                  type="button"
                  onClick={() => {
                    const tmp = strikerId;
                    setStrikerId(nonStrikerId);
                    setNonStrikerId(tmp);
                  }}
                  className="text-[var(--cp-primary)] inline-flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeftRight className="w-3 h-3" /> Swap
                </button>
              </div>
              <select
                aria-label="Non-Striker"
                value={nonStrikerId}
                onChange={(e) => setNonStrikerId(e.target.value)}
                className="w-full min-h-[40px] px-2.5 py-1.5 rounded-lg bg-[var(--cp-surface-2)] border border-[var(--cp-border)] text-sm"
              >
                {battingTeam.players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="cp-card p-3 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase text-[var(--cp-text-muted)]">
                <span>Bowler {inn?.needsNewBowler ? '(New!)' : ''}</span>
                <span className="font-mono tabular-nums">
                  {inn?.bowlers[bowlerId]?.wickets ?? 0}-{inn?.bowlers[bowlerId]?.runsConceded ?? 0}
                </span>
              </div>
              <select
                aria-label="Current Bowler"
                value={bowlerId}
                onChange={(e) => {
                  setBowlerId(e.target.value);
                  setBowlerWarning('');
                }}
                className="w-full min-h-[40px] px-2.5 py-1.5 rounded-lg bg-[var(--cp-surface-2)] border border-[var(--cp-border)] text-sm"
              >
                {bowlingTeam.players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              {bowlerWarning && (
                <div className="text-[11px] text-[var(--cp-warning)] flex items-center gap-1">
                  <ShieldAlert className="w-3 h-3 shrink-0" /> {bowlerWarning}
                </div>
              )}
            </div>
          </div>

          {/* Recent Deliveries Horizontal Sequence */}
          <div className="cp-card p-3 flex items-center gap-2 overflow-x-auto">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--cp-text-muted)] shrink-0">
              Recent
            </span>
            {(inn?.recentBalls ?? []).length === 0 ? (
              <span className="text-xs text-[var(--cp-text-muted)]">No balls bowled yet</span>
            ) : (
              (inn?.recentBalls ?? []).slice(-12).map((b) => (
                <span
                  key={b.deliveryId}
                  className={`min-w-9 h-9 px-2 rounded-lg flex items-center justify-center font-mono text-xs font-bold shrink-0 ${
                    b.isWicket
                      ? 'bg-[var(--cp-danger)] text-white'
                      : b.isBoundary
                        ? 'bg-[var(--cp-primary)] text-[var(--cp-primary-fg)]'
                        : 'bg-[var(--cp-surface-2)] text-[var(--cp-text)] border border-[var(--cp-border)]'
                  }`}
                >
                  {b.label}
                </span>
              ))
            )}
          </div>
        </div>

        {/* Right Column (One-Handed Mobile Keypad / Desktop Scoring Pad) */}
        <div className="lg:col-span-5 cp-card p-4 space-y-3">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[var(--cp-text-muted)]">
            <span>Scoring Controls</span>
            <span className="hidden sm:inline font-normal">Keys: 0–6, W, U</span>
          </div>

          <div className="grid grid-cols-4 gap-2.5">
            {[0, 1, 2, 3].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => commitDelivery({ runsOffBat: r }, `${r} run${r === 1 ? '' : 's'}`)}
                className="min-h-[56px] rounded-lg bg-[var(--cp-surface-2)] hover:border-[var(--cp-primary)] border border-[var(--cp-border)] text-xl font-black tabular-nums cursor-pointer"
              >
                {r}
              </button>
            ))}
            <button
              type="button"
              onClick={() =>
                commitDelivery(
                  { runsOffBat: match.config.extras.boundaryFourRuns, isBoundaryFour: true },
                  'FOUR!'
                )
              }
              className="min-h-[56px] rounded-lg bg-[var(--cp-primary)] hover:bg-[var(--cp-primary-hover)] text-[var(--cp-primary-fg)] text-xl font-black tabular-nums cursor-pointer"
            >
              {match.config.extras.boundaryFourRuns}
            </button>
            <button
              type="button"
              onClick={() => commitDelivery({ runsOffBat: 5 }, '5 runs')}
              className="min-h-[56px] rounded-lg bg-[var(--cp-surface-2)] hover:border-[var(--cp-primary)] border border-[var(--cp-border)] text-xl font-black tabular-nums cursor-pointer"
            >
              5
            </button>
            <button
              type="button"
              onClick={() =>
                commitDelivery(
                  { runsOffBat: match.config.extras.boundarySixRuns, isBoundarySix: true },
                  'SIX!'
                )
              }
              className="min-h-[56px] rounded-lg bg-[var(--cp-primary)] hover:bg-[var(--cp-primary-hover)] text-[var(--cp-primary-fg)] text-xl font-black tabular-nums cursor-pointer"
            >
              {match.config.extras.boundarySixRuns}
            </button>
            <button
              type="button"
              onClick={() => {
                setDismissedPlayerId(strikerId);
                setIncomingBatterId(availableBatters[0]?.id ?? '');
                setShowWicketModal(true);
              }}
              className="min-h-[56px] rounded-lg bg-[var(--cp-danger)] text-white text-sm font-black uppercase cursor-pointer"
            >
              Wicket
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs font-bold pt-1">
            <Button
              variant="outline"
              onClick={() => {
                setPendingExtra('wide');
                setExtraRunsInput(match.config.extras.wideRuns);
              }}
            >
              Wide
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setPendingExtra('no_ball');
                setExtraRunsInput(match.config.extras.noBallRuns);
              }}
            >
              No Ball
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setPendingExtra('bye');
                setExtraRunsInput(1);
              }}
            >
              Bye
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setPendingExtra('leg_bye');
                setExtraRunsInput(1);
              }}
            >
              Leg Bye
            </Button>
            <Button
              variant="outline"
              onClick={() => commitDelivery({ isDeadBall: true }, 'Dead ball')}
            >
              Dead Ball
            </Button>
            <Button variant="secondary" onClick={() => setShowUndoConfirm(true)}>
              <RotateCcw className="w-3.5 h-3.5" /> Undo
            </Button>
          </div>
        </div>
      </div>

      {/* Wicket Bottom Sheet / Modal */}
      <ResponsiveDialog
        open={showWicketModal}
        onClose={() => setShowWicketModal(false)}
        title="Record Wicket"
      >
        <div className="space-y-3 text-sm">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[var(--cp-text-muted)]">Dismissal Type</span>
            <select
              value={dismissalType}
              onChange={(e) => setDismissalType(e.target.value as DismissalType)}
              className="w-full min-h-[44px] bg-[var(--cp-surface-2)] border border-[var(--cp-border)] rounded-lg px-3 py-2"
            >
              {match.config.enabledDismissals.map((d) => (
                <option key={d} value={d}>
                  {d.replace(/_/g, ' ').toUpperCase()}
                </option>
              ))}
              {match.config.batting.allowRetiredHurt && (
                <option value="retired_hurt">RETIRED HURT</option>
              )}
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[var(--cp-text-muted)]">
              Dismissed Batter
            </span>
            <select
              value={dismissedPlayerId}
              onChange={(e) => setDismissedPlayerId(e.target.value)}
              className="w-full min-h-[44px] bg-[var(--cp-surface-2)] border border-[var(--cp-border)] rounded-lg px-3 py-2"
            >
              {[strikerId, nonStrikerId].filter(Boolean).map((pid) => {
                const p = battingTeam.players.find((x) => x.id === pid);
                return (
                  <option key={pid} value={pid}>
                    {p?.name ?? pid}
                  </option>
                );
              })}
            </select>
          </label>

          {['caught', 'run_out', 'stumped'].includes(dismissalType) && (
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[var(--cp-text-muted)]">Fielder</span>
              <select
                value={fielderId}
                onChange={(e) => setFielderId(e.target.value)}
                className="w-full min-h-[44px] bg-[var(--cp-surface-2)] border border-[var(--cp-border)] rounded-lg px-3 py-2"
              >
                <option value="">Select fielder...</option>
                {bowlingTeam.players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[var(--cp-text-muted)]">
              Incoming Batter
            </span>
            <select
              value={incomingBatterId}
              onChange={(e) => setIncomingBatterId(e.target.value)}
              className="w-full min-h-[44px] bg-[var(--cp-surface-2)] border border-[var(--cp-border)] rounded-lg px-3 py-2"
            >
              <option value="">None (All out / Last man)</option>
              {availableBatters.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[var(--cp-text-muted)]">
              Runs Completed Before Wicket
            </span>
            <input
              type="number"
              min={0}
              max={6}
              value={wicketRuns}
              onChange={(e) => setWicketRuns(Number(e.target.value) || 0)}
              className="w-full min-h-[44px] bg-[var(--cp-surface-2)] border border-[var(--cp-border)] rounded-lg px-3 py-2 tabular-nums"
            />
          </label>

          <Button
            variant="danger"
            className="w-full"
            onClick={async () => {
              await commitDelivery(
                {
                  runsOffBat: wicketRuns,
                  wicket: {
                    dismissalType,
                    dismissedPlayerId,
                    bowlerId,
                    fielderId: fielderId || undefined,
                    isRetiredHurt: dismissalType === 'retired_hurt',
                    incomingBatterId: incomingBatterId || undefined,
                  },
                },
                'WICKET!'
              );
              setShowWicketModal(false);
              setWicketRuns(0);
            }}
          >
            Confirm Wicket
          </Button>
        </div>
      </ResponsiveDialog>

      {/* Extras Dialog */}
      <ResponsiveDialog
        open={Boolean(pendingExtra)}
        onClose={() => setPendingExtra(null)}
        title={pendingExtra ? `Record ${pendingExtra.replace(/_/g, ' ').toUpperCase()}` : 'Extra'}
      >
        <div className="space-y-4">
          <label className="block space-y-1 text-sm">
            <span className="text-xs font-semibold text-[var(--cp-text-muted)]">
              Total Extra Runs
            </span>
            <input
              type="number"
              min={1}
              max={12}
              value={extraRunsInput}
              onChange={(e) => setExtraRunsInput(Math.max(1, Number(e.target.value) || 1))}
              className="w-full min-h-[44px] bg-[var(--cp-surface-2)] border border-[var(--cp-border)] rounded-lg px-3 py-2 tabular-nums"
            />
          </label>
          <Button
            className="w-full"
            onClick={async () => {
              if (!pendingExtra) return;
              await commitDelivery(
                { extraType: pendingExtra, extraRuns: extraRunsInput },
                `${pendingExtra.replace(/_/g, ' ')} +${extraRunsInput}`
              );
              setPendingExtra(null);
            }}
          >
            Confirm Extra
          </Button>
        </div>
      </ResponsiveDialog>

      {/* Undo Confirmation Dialog */}
      <ResponsiveDialog
        open={showUndoConfirm}
        onClose={() => setShowUndoConfirm(false)}
        title="Undo Last Delivery?"
      >
        <p className="text-sm text-[var(--cp-text-muted)]">
          This will void the most recent delivery in the event ledger and recalculate the innings
          score, strike rotation, and bowling figures.
        </p>
        <div className="flex gap-2 pt-2">
          <Button variant="outline" className="flex-1" onClick={() => setShowUndoConfirm(false)}>
            Cancel
          </Button>
          <Button variant="danger" className="flex-1" onClick={handleUndoLast}>
            Confirm Undo
          </Button>
        </div>
      </ResponsiveDialog>

      {/* Double Trouble Over Nomination Bottom Sheet / Dialog */}
      {dtConfig?.enabled && (
        <ResponsiveDialog
          open={showDtModal}
          onClose={() => setShowDtModal(false)}
          title="Nominate Double Trouble Over"
        >
          <div className="space-y-3 text-sm">
            <div className="p-3 rounded-lg bg-[var(--cp-surface-2)] border border-[var(--cp-border)] text-xs text-[var(--cp-text-muted)]">
              Mode:{' '}
              <strong className="text-[var(--cp-text)]">
                {dtConfig.mode === 'ispl_s4'
                  ? 'ISPL Season 4 (Fielding captain chooses bowler)'
                  : dtConfig.mode === 'batter_challenge'
                    ? 'Batter Challenge (Batting team chooses bowler)'
                    : `Custom (${dtConfig.bowlerSelectionAuthority.replace('_', ' ')})`}
              </strong>
              <div>
                Target: {dtConfig.targetRuns} runs • Success: {dtConfig.successMultiplier}x • Fail:{' '}
                {dtConfig.failureMultiplier}x
                {dtConfig.wicketPenalty.enabled
                  ? ` • Wicket Penalty: -${dtConfig.wicketPenalty.runsPerWicket}/wkt`
                  : ''}
              </div>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[var(--cp-text-muted)]">
                Select Over ({dtConfig.eligibleOverStart}–{dtConfig.eligibleOverEnd})
              </span>
              <input
                type="number"
                min={dtConfig.eligibleOverStart}
                max={dtConfig.eligibleOverEnd}
                value={dtOverInput}
                onChange={(e) => setDtOverInput(Number(e.target.value) || dtConfig.eligibleOverStart)}
                className="w-full min-h-[44px] bg-[var(--cp-surface-2)] border border-[var(--cp-border)] rounded-lg px-3 py-2 tabular-nums"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[var(--cp-text-muted)]">
                Select Bowler (
                {dtConfig.bowlerSelectionAuthority === 'fielding_captain'
                  ? 'Fielding Captain'
                  : 'Batting Team'}
                )
              </span>
              <select
                value={dtBowlerInput}
                onChange={(e) => setDtBowlerInput(e.target.value)}
                className="w-full min-h-[44px] bg-[var(--cp-surface-2)] border border-[var(--cp-border)] rounded-lg px-3 py-2"
              >
                {bowlingTeam.players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>

            {dtError && (
              <div className="text-xs font-semibold text-[var(--cp-danger)]">{dtError}</div>
            )}

            <Button className="w-full" onClick={handleNominateDoubleTrouble}>
              Lock Nomination & Bowler
            </Button>
          </div>
        </ResponsiveDialog>
      )}
    </div>
  );
}

export default function LiveScorerPage({ params }: { params: Promise<{ matchId: string }> }) {
  const { matchId } = use(params);
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--cp-bg)] text-[var(--cp-text)] flex items-center justify-center">
          Loading...
        </div>
      }
    >
      <ScorerContent matchId={matchId} />
    </Suspense>
  );
}
