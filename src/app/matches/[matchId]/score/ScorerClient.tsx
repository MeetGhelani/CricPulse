'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowLeftRight,
  KeyRound,
  Pencil,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Target,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type {
  DeliveryEvent,
  DismissalType,
  DoubleTroubleNomination,
  ExtraType,
  MatchRecord,
  MatchState,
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
import { Select } from '@/components/ui/Select';
import { useAdminAuth } from '@/components/AdminAuthProvider';
import {
  DEFAULT_TV_PREFS,
  TV_PREF_LABELS,
  loadTvPrefs,
  saveTvPrefs,
  type TvDisplayPrefs,
} from '@/lib/tv-display-prefs';
import { CelebrationOverlay } from '@/components/CelebrationOverlay';
import { isSoundEnabled, playKeyTick, setSoundEnabled } from '@/lib/audio/sound-engine';
import { triggerHaptic } from '@/lib/audio/haptics';

function ScorerContent({
  matchId,
  initialMatch,
  initialState,
}: {
  matchId: string;
  initialMatch: MatchRecord | null;
  initialState: MatchState | null;
}) {
  const searchParams = useSearchParams();
  const tokenParam = searchParams.get('token');

  const { match, state, loading, error, setMatch, setState, refresh, broadcastUpdate } =
    useLiveMatch(matchId, {
      initialMatch,
      initialState,
    });
  const { isAdmin } = useAdminAuth();

  const [tokenInput, setTokenInput] = useState<string>('');
  const [authorized, setAuthorized] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string>('');

  const [strikerId, setStrikerId] = useState<string>('');
  const [nonStrikerId, setNonStrikerId] = useState<string>('');
  const [bowlerId, setBowlerId] = useState<string>('');
  const [activeInnings, setActiveInnings] = useState<number>(1);
  const lastSyncedKeyRef = useRef<string | null>(null);

  const [online, setOnline] = useState<boolean>(true);
  const [syncing, setSyncing] = useState<boolean>(false);
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [bowlerWarning, setBowlerWarning] = useState<string>('');
  const [feedback, setFeedback] = useState<string>('');

  // Dialogs
  const [showWicketModal, setShowWicketModal] = useState(false);
  const [showUndoConfirm, setShowUndoConfirm] = useState(false);
  const [showBowlerModal, setShowBowlerModal] = useState(false);
  const [showTvDisplayModal, setShowTvDisplayModal] = useState(false);
  const [tvPrefs, setTvPrefs] = useState<TvDisplayPrefs>(DEFAULT_TV_PREFS);
  const [savingTvPrefs, setSavingTvPrefs] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [dismissalType, setDismissalType] = useState<DismissalType>('bowled');
  const [dismissedPlayerId, setDismissedPlayerId] = useState<string>('');
  const [fielderId, setFielderId] = useState<string>('');
  const [incomingBatterId, setIncomingBatterId] = useState<string>('');
  const [wicketRuns, setWicketRuns] = useState<string>('0');

  const [pendingExtra, setPendingExtra] = useState<ExtraType | null>(null);
  const [extraRunsInput, setExtraRunsInput] = useState<number>(1);

  // Double Trouble Over nomination dialog
  const [showDtModal, setShowDtModal] = useState(false);
  const [dtOverInput, setDtOverInput] = useState<number>(6);
  const [dtBowlerInput, setDtBowlerInput] = useState<string>('');
  const [dtError, setDtError] = useState<string>('');

  // Inline player rename dialog
  const [renameTarget, setRenameTarget] = useState<{ id: string; name: string } | null>(null);
  const [renameInput, setRenameInput] = useState<string>('');
  const [renaming, setRenaming] = useState(false);
  const [renameError, setRenameError] = useState<string>('');

  // Custom batting target dialog
  const [showTargetModal, setShowTargetModal] = useState(false);
  const [targetInput, setTargetInput] = useState<string>('');
  const [savingTarget, setSavingTarget] = useState(false);

  const deviceId = typeof window !== 'undefined' ? getOrCreateDeviceId() : 'server';

  useEffect(() => {
    const initAuth = async () => {
      if (isAdmin) {
        setAuthorized(true);
        return;
      }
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
  }, [matchId, tokenParam, deviceId, isAdmin]);

  useEffect(() => {
    setTvPrefs(loadTvPrefs());
    setSoundOn(isSoundEnabled());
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
    const syncKey = `${innNum}:${state.lastSequenceNo}`;
    const sequenceChanged = lastSyncedKeyRef.current !== syncKey;
    lastSyncedKeyRef.current = syncKey;

    setActiveInnings(innNum);
    const inn = state.innings[innNum];
    const { battingSide, bowlingSide } = getInningsSides(
      innNum,
      match.tossWinnerSide ?? 'A',
      match.tossDecision ?? 'bat',
      match.config
    );
    const batPlayers = match.teams[battingSide].players;
    const bowlPlayers = match.teams[bowlingSide].players;

    if (sequenceChanged) {
      if (inn?.strikerId) setStrikerId(inn.strikerId);
      else setStrikerId((prev) => prev || batPlayers[0]?.id || '');

      if (inn?.nonStrikerId) setNonStrikerId(inn.nonStrikerId);
      else setNonStrikerId((prev) => prev || batPlayers[1]?.id || '');

      if (inn?.currentBowlerId && !inn.needsNewBowler) setBowlerId(inn.currentBowlerId);
      else setBowlerId((prev) => prev || bowlPlayers[0]?.id || '');
    }

    getPendingEvents(match.id)
      .then((evs) => setPendingCount(evs.length))
      .catch(() => {});
  }, [match, state]);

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
      if (innState?.isCompleted || state.status === 'completed') return;
      if (innState) {
        const check = validateBowlerSelection(innState, bowlerId, match.config);
        setBowlerWarning(check.valid ? '' : check.reason ?? 'Bowler restriction');
      }

      const nextSeq = state.lastSequenceNo + 1;
      const id = crypto.randomUUID();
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
      playKeyTick();
      if (partial.wicket && !partial.wicket.isRetiredHurt) {
        triggerHaptic('wicket');
      } else if (partial.isBoundaryFour || partial.isBoundarySix) {
        triggerHaptic('boundary');
      } else {
        triggerHaptic('tap');
      }
      if (label) {
        setFeedback(label);
        setTimeout(() => setFeedback(''), 1400);
      }

      const nextInn = nextState.innings[activeInnings];
      if (nextInn?.strikerId) setStrikerId(nextInn.strikerId);
      if (nextInn?.nonStrikerId) setNonStrikerId(nextInn.nonStrikerId);
      if (nextInn?.needsNewBowler && !nextInn.isCompleted) {
        setShowBowlerModal(true);
      }

      // Push instant update to live spectators/TV before background DB sync completes
      broadcastUpdate(updatedMatch, nextState);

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
        if (res.remainingCount === 0) broadcastUpdate();
      }
    },
    [
      match,
      state,
      strikerId,
      nonStrikerId,
      bowlerId,
      activeInnings,
      deviceId,
      setMatch,
      setState,
      broadcastUpdate,
    ]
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
    playKeyTick();
    triggerHaptic('wicket');
    broadcastUpdate(updatedMatch, nextState);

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
      if (res.remainingCount === 0) broadcastUpdate();
    }
  }, [match, state, activeInnings, setMatch, setState, broadcastUpdate]);

  useEffect(() => {
    if (!authorized || showWicketModal || pendingExtra || showUndoConfirm || showBowlerModal) return;
    const activeInn = state?.innings[activeInnings];
    const locked = Boolean(activeInn?.isCompleted || state?.status === 'completed');
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.key.toLowerCase() === 'u') {
        setShowUndoConfirm(true);
        return;
      }
      if (locked) return;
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
        setIncomingBatterId('');
        if (activeInn?.isFreeHit) setDismissalType('run_out');
        setShowWicketModal(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    authorized,
    showWicketModal,
    pendingExtra,
    showUndoConfirm,
    showBowlerModal,
    commitDelivery,
    match?.config,
    strikerId,
  ]);

  useEffect(() => {
    if (match?.config.tvDisplayPrefs && !showTvDisplayModal) {
      setTvPrefs({ ...DEFAULT_TV_PREFS, ...match.config.tvDisplayPrefs });
    }
  }, [match?.config.tvDisplayPrefs, showTvDisplayModal]);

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
  const isScoringLocked = Boolean(inn?.isCompleted || state.status === 'completed');
  const { battingSide, bowlingSide } = getInningsSides(
    activeInnings,
    match.tossWinnerSide ?? 'A',
    match.tossDecision ?? 'bat',
    match.config
  );
  const battingTeam = match.teams[battingSide];
  const bowlingTeam = match.teams[bowlingSide];
  const availableBatters = battingTeam.players.filter(
    (p) => !inn?.batters[p.id]?.isOut && p.id !== strikerId && p.id !== nonStrikerId
  );

  const openRenamePlayer = (playerId: string) => {
    const p =
      battingTeam.players.find((x) => x.id === playerId) ??
      bowlingTeam.players.find((x) => x.id === playerId);
    if (!p) return;
    setRenameTarget({ id: p.id, name: p.name });
    setRenameInput(p.name);
    setRenameError('');
  };

  const handleSaveTvPrefs = async () => {
    if (!match) return;
    setSavingTvPrefs(true);
    try {
      saveTvPrefs(tvPrefs);
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (tokenInput) headers['x-scoring-token'] = tokenInput;
      const res = await fetch(`/api/matches/${encodeURIComponent(match.id)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ tvDisplayPrefs: tvPrefs }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.match && data.state) {
        setMatch(data.match);
        setState(data.state);
        await saveMatchLocal(data.match).catch(() => {});
        broadcastUpdate();
      }
      setShowTvDisplayModal(false);
      setFeedback('TV display settings saved');
      setTimeout(() => setFeedback(''), 2000);
    } catch {
      setShowTvDisplayModal(false);
      setFeedback('Saved locally');
      setTimeout(() => setFeedback(''), 2000);
    } finally {
      setSavingTvPrefs(false);
    }
  };

  const handleRenamePlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTarget) return;
    const trimmed = renameInput.trim();
    if (!trimmed) {
      setRenameError('Player name cannot be empty.');
      return;
    }
    setRenaming(true);
    setRenameError('');
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (tokenInput) headers['x-scoring-token'] = tokenInput;
      const res = await fetch(`/api/matches/${encodeURIComponent(match.id)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ renamePlayer: { matchPlayerId: renameTarget.id, name: trimmed } }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setRenameError(data.error ?? 'Failed to rename player');
        setRenaming(false);
        return;
      }
      if (data.match && data.state) {
        setMatch(data.match);
        setState(data.state);
        await saveMatchLocal(data.match).catch(() => {});
        broadcastUpdate();
      }
      setRenameTarget(null);
      setFeedback(`Renamed to ${trimmed}`);
      setTimeout(() => setFeedback(''), 1800);
    } catch {
      setRenameError('Network error while renaming player.');
    } finally {
      setRenaming(false);
    }
  };

  const handleSaveCustomTarget = async (nextTarget: number | null) => {
    if (!match) return;
    setSavingTarget(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (tokenInput) headers['x-scoring-token'] = tokenInput;
      const res = await fetch(`/api/matches/${encodeURIComponent(match.id)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          customTarget: { inningsNumber: activeInnings, targetRuns: nextTarget },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.match && data.state) {
        setMatch(data.match);
        setState(data.state);
        await saveMatchLocal(data.match).catch(() => {});
        broadcastUpdate(data.match, data.state);
      }
      setShowTargetModal(false);
      setFeedback(nextTarget ? `Target set: ${nextTarget}` : 'Target reset');
      setTimeout(() => setFeedback(''), 1800);
    } finally {
      setSavingTarget(false);
    }
  };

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
    <div className="h-[100dvh] overflow-hidden bg-[var(--cp-bg)] text-[var(--cp-text)] flex flex-col">
      <CelebrationOverlay
        deliveries={match.deliveries}
        freeHitEnabled={match.config.bowling.freeHitOnNoBall}
      />
      {/* Compact Match Header */}
      <header className="shrink-0 px-3 sm:px-6 h-12 sm:h-14 bg-[var(--cp-surface)] border-b border-[var(--cp-border)] flex items-center justify-between gap-2 z-20">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href={`/matches/${match.publicId}`}
            aria-label="Back to match page"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)] hover:border-[var(--cp-primary)]/60 text-[var(--cp-text)] shrink-0 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="min-w-0">
            <div className="font-bold text-sm truncate leading-tight">{match.name}</div>
            <div className="text-[11px] text-[var(--cp-text-muted)] truncate">
              Inn {activeInnings} • {battingTeam.shortName} vs {bowlingTeam.shortName}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              const next = !soundOn;
              setSoundOn(next);
              setSoundEnabled(next);
              if (next) playKeyTick();
            }}
            aria-label={soundOn ? 'Mute sound effects' : 'Enable sound effects'}
            title={soundOn ? 'Sound On' : 'Sound Muted'}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)] hover:border-[var(--cp-primary)]/60 text-[var(--cp-text)] cursor-pointer transition-colors"
          >
            {soundOn ? (
              <Volume2 className="w-4 h-4 text-[var(--cp-primary)]" />
            ) : (
              <VolumeX className="w-4 h-4 text-[var(--cp-text-muted)]" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setShowTvDisplayModal(true)}
            aria-label="Customize TV Display"
            title="Customize TV Display Sections"
            className="min-w-[40px] min-h-[40px] px-2.5 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)] hover:border-[var(--cp-primary)]/60 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <SlidersHorizontal className="w-4 h-4 text-[var(--cp-primary)]" />
            <span className="hidden md:inline">TV Display</span>
          </button>
          <SyncStatusBadge
            online={online}
            syncing={syncing}
            pendingCount={pendingCount}
            compact
            onSyncClick={() =>
              flushPendingEvents(match.id).then((r) => setPendingCount(r.remainingCount))
            }
          />
          <div className="hidden sm:block">
            <ThemeSwitcher />
          </div>
          <div className="sm:hidden">
            <ThemeSwitcher compact />
          </div>
        </div>
      </header>

      {/* Main Responsive Scoring Workspace */}
      <div className="flex-1 min-h-0 max-w-7xl w-full mx-auto p-2.5 sm:p-6 flex flex-col justify-between lg:grid lg:grid-cols-12 gap-2 sm:gap-4 lg:items-start overflow-hidden">
        {/* Left Column (Score, Batters, Bowler, Recent Balls) */}
        <div className="lg:col-span-7 flex flex-col gap-2 sm:gap-3.5 min-h-0 overflow-visible">
          {/* Score Panel */}
          <div className="cp-card p-2.5 sm:p-5 space-y-1 sm:space-y-3 shrink-0">
            <div className="min-h-[26px] flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--cp-primary)] truncate">
                {battingTeam.name} Batting
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                {inn?.isSuperOver && (
                  <span className="px-2 py-0.5 rounded bg-[var(--cp-primary)] text-[var(--cp-primary-fg)] text-[10px] font-black uppercase whitespace-nowrap">
                    Super Over
                  </span>
                )}
                {inn?.incomingBatterId && inn.batters[inn.incomingBatterId] && (
                  <span className="px-2 py-0.5 rounded bg-[var(--cp-success)]/15 text-[var(--cp-success)] text-[11px] font-bold whitespace-nowrap">
                    Coming Next: {inn.batters[inn.incomingBatterId].name}
                  </span>
                )}
                {inn?.isFreeHit && (
                  <span className="px-2 py-0.5 rounded bg-[var(--cp-warning)]/15 text-[var(--cp-warning)] text-[11px] font-bold uppercase whitespace-nowrap">
                    Free Hit
                  </span>
                )}
                <span
                  aria-live="polite"
                  className={`px-2 py-0.5 rounded bg-[var(--cp-success)]/15 text-[var(--cp-success)] text-[11px] font-bold whitespace-nowrap transition-opacity duration-150 ${
                    feedback ? 'opacity-100' : 'opacity-0 pointer-events-none'
                  }`}
                >
                  {feedback || '\u00A0'}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-baseline justify-between gap-2 sm:gap-3">
              <div className="text-4xl sm:text-6xl font-black tabular-nums tracking-tight leading-none">
                {inn ? `${inn.totalRuns}/${inn.totalWickets}` : '0/0'}
                <span className="text-lg sm:text-2xl font-semibold text-[var(--cp-text-muted)] ml-2.5">
                  ({inn?.oversDisplay ?? '0.0'} / {match.config.oversPerInnings ?? '∞'})
                </span>
              </div>

              <div className="flex items-end gap-3 sm:gap-4 text-xs font-mono">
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
                <button
                  type="button"
                  onClick={() => {
                    setTargetInput(inn?.targetRuns ? String(inn.targetRuns) : '');
                    setShowTargetModal(true);
                  }}
                  title="Set or edit batting target"
                  className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)] hover:border-[var(--cp-primary)] text-[11px] font-sans font-semibold text-[var(--cp-text)] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Target className="w-3.5 h-3.5 text-[var(--cp-primary)]" />
                  <span className="hidden sm:inline">Target</span>
                </button>
              </div>
            </div>

            {inn?.isCompleted &&
              (activeInnings < match.config.inningsPerTeam * 2 ||
                (state.status === 'innings_break' &&
                  Boolean(state.resultSummary?.includes('Super Over')))) && (
                <div className="p-3 rounded-lg bg-[var(--cp-success)]/10 border border-[var(--cp-success)]/30 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--cp-success)]">
                    {activeInnings >= match.config.inningsPerTeam * 2
                      ? state.resultSummary
                      : `Innings ${activeInnings} complete (${inn.closureReason}).`}
                  </span>
                  <Button
                    size="sm"
                    onClick={() => {
                      const nextInnNum = activeInnings + 1;
                      const sides = getInningsSides(
                        nextInnNum,
                        match.tossWinnerSide ?? 'A',
                        match.tossDecision ?? 'bat',
                        match.config
                      );
                      setActiveInnings(nextInnNum);
                      setStrikerId(match.teams[sides.battingSide].players[0]?.id ?? '');
                      setNonStrikerId(match.teams[sides.battingSide].players[1]?.id ?? '');
                      setBowlerId(match.teams[sides.bowlingSide].players[0]?.id ?? '');
                    }}
                  >
                    {activeInnings + 1 > match.config.inningsPerTeam * 2
                      ? activeInnings % 2 === 0
                        ? 'Start Super Over'
                        : 'Start Super Over Chase'
                      : `Start Innings ${activeInnings + 1}`}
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
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 sm:gap-2.5 shrink-0">
            <div className="cp-card px-2.5 py-2 sm:p-3 space-y-1 sm:space-y-1.5 border-[var(--cp-primary)]/50">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase text-[var(--cp-primary)]">
                <span className="inline-flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--cp-primary)]" />
                  Striker *
                </span>
                <span className="font-mono tabular-nums text-[var(--cp-text)]">
                  {inn?.batters[strikerId]?.runs ?? 0}{' '}
                  <span className="text-[var(--cp-text-muted)] font-normal">
                    ({inn?.batters[strikerId]?.balls ?? 0})
                  </span>
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="flex-1 min-w-0">
                  <Select
                    ariaLabel="Striker"
                    value={strikerId}
                    onChange={(nextId) => {
                      if (nextId === nonStrikerId && strikerId) {
                        setNonStrikerId(strikerId);
                      }
                      setStrikerId(nextId);
                    }}
                    options={battingTeam.players.map((p) => ({
                      value: p.id,
                      label: p.name,
                      sublabel: p.playingRole,
                    }))}
                  />
                </div>
                {strikerId && (
                  <button
                    type="button"
                    onClick={() => openRenamePlayer(strikerId)}
                    title="Edit striker name"
                    aria-label="Edit striker name"
                    className="min-w-[36px] min-h-[36px] p-1.5 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)] hover:border-[var(--cp-primary)] text-[var(--cp-text-muted)] hover:text-[var(--cp-text)] flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="cp-card px-2.5 py-2 sm:p-3 space-y-1 sm:space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase text-[var(--cp-text-muted)] gap-2">
                <span>Non-Striker</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono tabular-nums text-[var(--cp-text)]">
                    {inn?.batters[nonStrikerId]?.runs ?? 0}{' '}
                    <span className="text-[var(--cp-text-muted)] font-normal">
                      ({inn?.batters[nonStrikerId]?.balls ?? 0})
                    </span>
                  </span>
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
              </div>
              <div className="flex items-center gap-1.5">
                <div className="flex-1 min-w-0">
                  <Select
                    ariaLabel="Non-Striker"
                    value={nonStrikerId}
                    onChange={(nextId) => {
                      if (nextId === strikerId && nonStrikerId) {
                        setStrikerId(nonStrikerId);
                      }
                      setNonStrikerId(nextId);
                    }}
                    options={battingTeam.players.map((p) => ({
                      value: p.id,
                      label: p.name,
                      sublabel: p.playingRole,
                    }))}
                  />
                </div>
                {nonStrikerId && (
                  <button
                    type="button"
                    onClick={() => openRenamePlayer(nonStrikerId)}
                    title="Edit non-striker name"
                    aria-label="Edit non-striker name"
                    className="min-w-[36px] min-h-[36px] p-1.5 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)] hover:border-[var(--cp-primary)] text-[var(--cp-text-muted)] hover:text-[var(--cp-text)] flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="cp-card px-2.5 py-2 sm:p-3 space-y-1 sm:space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase text-[var(--cp-text-muted)]">
                <span>Bowler {inn?.needsNewBowler ? '(New!)' : ''}</span>
                <span className="font-mono tabular-nums text-[var(--cp-text)]">
                  {inn?.bowlers[bowlerId]?.wickets ?? 0}-{inn?.bowlers[bowlerId]?.runsConceded ?? 0}{' '}
                  <span className="text-[var(--cp-text-muted)] font-normal">
                    ({inn?.bowlers[bowlerId]?.oversDisplay ?? '0.0'})
                  </span>
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="flex-1 min-w-0">
                  <Select
                    ariaLabel="Current Bowler"
                    value={bowlerId}
                    onChange={(val) => {
                      setBowlerId(val);
                      setBowlerWarning('');
                    }}
                    options={bowlingTeam.players.map((p) => ({
                      value: p.id,
                      label: p.name,
                      sublabel: p.bowlingStyle || p.playingRole,
                    }))}
                  />
                </div>
                {bowlerId && (
                  <button
                    type="button"
                    onClick={() => openRenamePlayer(bowlerId)}
                    title="Edit bowler name"
                    aria-label="Edit bowler name"
                    className="min-w-[34px] min-h-[34px] p-1.5 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)] hover:border-[var(--cp-primary)] text-[var(--cp-text-muted)] hover:text-[var(--cp-text)] flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              {bowlerWarning && (
                <div className="text-[11px] text-[var(--cp-warning)] flex items-center gap-1">
                  <ShieldAlert className="w-3 h-3 shrink-0" /> {bowlerWarning}
                </div>
              )}
            </div>
          </div>

          {/* Recent Deliveries (Fixed label, horizontally scrollable balls) */}
          <div className="cp-card p-2 sm:p-3 flex items-center gap-2 shrink-0">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--cp-text-muted)] shrink-0">
              Recent
            </span>
            <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto flex-1 min-w-0 py-0.5">
              {(inn?.recentBalls ?? []).length === 0 ? (
                <span className="text-xs text-[var(--cp-text-muted)]">No balls bowled yet</span>
              ) : (
                (inn?.recentBalls ?? []).slice(-12).map((b) => (
                  <span
                    key={b.deliveryId}
                    className={`min-w-7 h-7 sm:min-w-9 sm:h-9 px-1.5 sm:px-2 rounded-lg flex items-center justify-center font-mono text-xs font-bold shrink-0 ${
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
        </div>

        {/* Right Column (One-Handed Mobile Keypad / Desktop Scoring Pad) */}
        <div className="shrink-0 lg:col-span-5 cp-card p-2.5 sm:p-5 space-y-2 sm:space-y-3 z-10">
          <div className="flex items-center justify-between text-[11px] sm:text-xs font-bold uppercase tracking-wider text-[var(--cp-text-muted)]">
            <span>Scoring Controls</span>
            <span className="hidden lg:inline font-normal">
              {isScoringLocked ? 'Locked (Undo to edit)' : 'Keys: 0–6, W, U'}
            </span>
          </div>

          {isScoringLocked && (
            <div className="p-2.5 rounded-lg bg-[var(--cp-warning)]/15 border border-[var(--cp-warning)]/40 text-xs flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-[var(--cp-text)]">
                {state.status === 'completed'
                  ? state.resultSummary || 'Match complete — scoring locked.'
                  : `Innings ${activeInnings} complete (${inn?.closureReason?.replace(/_/g, ' ') || 'ended'}).`}
              </span>
              {state.status === 'completed' && (
                <Link
                  href={`/matches/${match.publicId}/scorecard`}
                  className="font-bold text-[var(--cp-primary)] underline"
                >
                  Scorecard
                </Link>
              )}
            </div>
          )}

          <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5">
            {[0, 1, 2, 3].map((r) => (
              <button
                key={r}
                type="button"
                disabled={isScoringLocked}
                onClick={() => commitDelivery({ runsOffBat: r }, `${r} run${r === 1 ? '' : 's'}`)}
                className="min-h-[44px] sm:min-h-[60px] rounded-xl bg-[var(--cp-surface-2)] hover:border-[var(--cp-primary)]/70 active:scale-[0.97] border border-[var(--cp-border)] text-lg sm:text-xl font-black tabular-nums cursor-pointer transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {r}
              </button>
            ))}
            <button
              type="button"
              disabled={isScoringLocked}
              onClick={() =>
                commitDelivery(
                  { runsOffBat: match.config.extras.boundaryFourRuns, isBoundaryFour: true },
                  'FOUR!'
                )
              }
              className="min-h-[44px] sm:min-h-[60px] rounded-xl bg-[var(--cp-primary)] hover:bg-[var(--cp-primary-hover)] active:scale-[0.97] text-[var(--cp-primary-fg)] text-lg sm:text-xl font-black tabular-nums cursor-pointer transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {match.config.extras.boundaryFourRuns}
            </button>
            <button
              type="button"
              disabled={isScoringLocked}
              onClick={() => commitDelivery({ runsOffBat: 5 }, '5 runs')}
              className="min-h-[44px] sm:min-h-[60px] rounded-xl bg-[var(--cp-surface-2)] hover:border-[var(--cp-primary)]/70 active:scale-[0.97] border border-[var(--cp-border)] text-lg sm:text-xl font-black tabular-nums cursor-pointer transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            >
              5
            </button>
            <button
              type="button"
              disabled={isScoringLocked}
              onClick={() =>
                commitDelivery(
                  { runsOffBat: match.config.extras.boundarySixRuns, isBoundarySix: true },
                  'SIX!'
                )
              }
              className="min-h-[44px] sm:min-h-[60px] rounded-xl bg-[var(--cp-primary)] hover:bg-[var(--cp-primary-hover)] active:scale-[0.97] text-[var(--cp-primary-fg)] text-lg sm:text-xl font-black tabular-nums cursor-pointer transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {match.config.extras.boundarySixRuns}
            </button>
            <button
              type="button"
              disabled={isScoringLocked}
              onClick={() => {
                setDismissedPlayerId(strikerId);
                setIncomingBatterId('');
                if (inn?.isFreeHit) setDismissalType('run_out');
                setShowWicketModal(true);
              }}
              className="min-h-[44px] sm:min-h-[60px] rounded-xl bg-[var(--cp-danger)] hover:opacity-90 active:scale-[0.97] text-white text-xs sm:text-sm font-black uppercase cursor-pointer transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Wicket
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5 sm:gap-2 text-xs font-bold">
            <Button
              variant="outline"
              disabled={isScoringLocked}
              className="min-h-[44px] rounded-xl"
              onClick={() => {
                setPendingExtra('wide');
                setExtraRunsInput(match.config.extras.wideRuns);
              }}
            >
              Wide
            </Button>
            <Button
              variant="outline"
              disabled={isScoringLocked}
              className="min-h-[44px] rounded-xl"
              onClick={() => {
                setPendingExtra('no_ball');
                setExtraRunsInput(match.config.extras.noBallRuns);
              }}
            >
              No Ball
            </Button>
            <Button
              variant="outline"
              disabled={isScoringLocked}
              className="min-h-[44px] rounded-xl"
              onClick={() => {
                setPendingExtra('bye');
                setExtraRunsInput(1);
              }}
            >
              Bye
            </Button>
            <Button
              variant="outline"
              disabled={isScoringLocked}
              className="min-h-[44px] rounded-xl"
              onClick={() => {
                setPendingExtra('leg_bye');
                setExtraRunsInput(1);
              }}
            >
              Leg Bye
            </Button>
            <Button
              variant="outline"
              disabled={isScoringLocked}
              className="min-h-[44px] rounded-xl"
              onClick={() => commitDelivery({ isDeadBall: true }, 'Dead ball')}
            >
              Dead Ball
            </Button>
            <Button
              variant="secondary"
              className="min-h-[44px] rounded-xl"
              onClick={() => setShowUndoConfirm(true)}
            >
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
          {inn?.isFreeHit && (
            <div className="p-2.5 rounded-lg bg-[var(--cp-warning)]/15 border border-[var(--cp-warning)]/40 text-[var(--cp-warning)] text-xs font-bold">
              FREE HIT ACTIVE — Only Run Out, Hit Ball Twice, or Obstructing Field allowed.
            </div>
          )}
          <div className="space-y-1">
            <span className="text-xs font-semibold text-[var(--cp-text-muted)] block">
              Dismissal Type
            </span>
            <Select
              ariaLabel="Dismissal type"
              value={dismissalType}
              onChange={(v) => setDismissalType(v as DismissalType)}
              options={[
                ...(inn?.isFreeHit
                  ? match.config.enabledDismissals.filter((d) =>
                      ['run_out', 'hit_ball_twice', 'obstructing_field', 'retired_out'].includes(d)
                    )
                  : match.config.enabledDismissals
                ).map((d) => ({
                  value: d,
                  label: d.replace(/_/g, ' ').toUpperCase(),
                })),
                ...(match.config.batting.allowRetiredHurt
                  ? [{ value: 'retired_hurt', label: 'RETIRED HURT' }]
                  : []),
              ]}
            />
          </div>

          <div className="space-y-1">
            <span className="text-xs font-semibold text-[var(--cp-text-muted)] block">
              Dismissed Batter
            </span>
            <Select
              ariaLabel="Dismissed batter"
              value={dismissedPlayerId}
              onChange={setDismissedPlayerId}
              options={[strikerId, nonStrikerId].filter(Boolean).map((pid) => {
                const p = battingTeam.players.find((x) => x.id === pid);
                return { value: pid, label: p?.name ?? pid };
              })}
            />
          </div>

          {['caught', 'run_out', 'stumped'].includes(dismissalType) && (
            <div className="space-y-1">
              <span className="text-xs font-semibold text-[var(--cp-text-muted)] block">
                Fielder
              </span>
              <Select
                ariaLabel="Fielder"
                value={fielderId}
                onChange={setFielderId}
                placeholder="Select fielder..."
                options={[
                  { value: '', label: 'Select fielder...' },
                  ...bowlingTeam.players.map((p) => ({ value: p.id, label: p.name })),
                ]}
              />
            </div>
          )}

          <div className="space-y-1">
            <span className="text-xs font-semibold text-[var(--cp-text-muted)] block">
              Incoming Batter {availableBatters.length > 0 ? '*' : ''}
            </span>
            <div className="flex items-center gap-1.5">
              <div className="flex-1 min-w-0">
                <Select
                  ariaLabel="Incoming batter"
                  value={incomingBatterId}
                  onChange={setIncomingBatterId}
                  placeholder={
                    availableBatters.length > 0
                      ? 'Select incoming batter (required)...'
                      : 'None (All out / Last man)'
                  }
                  options={
                    availableBatters.length > 0
                      ? availableBatters.map((p) => ({ value: p.id, label: p.name }))
                      : [{ value: '', label: 'None (All out / Last man)' }]
                  }
                />
              </div>
              {incomingBatterId && (
                <button
                  type="button"
                  onClick={() => openRenamePlayer(incomingBatterId)}
                  title="Edit incoming batter name"
                  aria-label="Edit incoming batter name"
                  className="min-w-[38px] min-h-[38px] p-1.5 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)] hover:border-[var(--cp-primary)] text-[var(--cp-text-muted)] hover:text-[var(--cp-text)] flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {availableBatters.length > 0 && !incomingBatterId && (
              <p className="text-[11px] text-[var(--cp-warning)] font-medium">
                Select the next batter before confirming wicket.
              </p>
            )}
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[var(--cp-text-muted)]">
              Runs Completed Before Wicket
            </span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={6}
              placeholder="0"
              value={wicketRuns}
              onFocus={(e) => e.target.select()}
              onChange={(e) => setWicketRuns(e.target.value)}
              className="w-full min-h-[44px] bg-[var(--cp-surface-2)] border border-[var(--cp-border)] rounded-lg px-3 py-2 tabular-nums"
            />
          </label>

          <Button
            variant="danger"
            className="w-full"
            disabled={availableBatters.length > 0 && !incomingBatterId}
            onClick={async () => {
              await commitDelivery(
                {
                  runsOffBat: Math.max(0, Math.min(6, Number(wicketRuns) || 0)),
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
              setWicketRuns('0');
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
          <div className="space-y-2">
            <span className="text-xs font-semibold text-[var(--cp-text-muted)] block">
              Total Extra Runs
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Decrease extra runs"
                onClick={() => setExtraRunsInput((v) => Math.max(1, v - 1))}
                className="min-w-[48px] min-h-[48px] rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)] hover:border-[var(--cp-primary)] text-lg font-bold cursor-pointer"
              >
                −
              </button>
              <input
                type="number"
                min={1}
                max={12}
                value={extraRunsInput}
                onChange={(e) => setExtraRunsInput(Math.max(1, Number(e.target.value) || 1))}
                className="flex-1 min-h-[48px] bg-[var(--cp-surface-2)] border border-[var(--cp-border)] rounded-lg px-3 py-2 text-center text-lg font-bold tabular-nums"
              />
              <button
                type="button"
                aria-label="Increase extra runs"
                onClick={() => setExtraRunsInput((v) => Math.min(12, v + 1))}
                className="min-w-[48px] min-h-[48px] rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)] hover:border-[var(--cp-primary)] text-lg font-bold cursor-pointer"
              >
                +
              </button>
            </div>
            <div className="grid grid-cols-6 gap-1.5 pt-1">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setExtraRunsInput(n)}
                  className={`min-h-[38px] rounded-lg border text-xs font-bold tabular-nums cursor-pointer transition-colors ${
                    extraRunsInput === n
                      ? 'bg-[var(--cp-primary)] text-[var(--cp-primary-fg)] border-transparent'
                      : 'bg-[var(--cp-surface-2)] border-[var(--cp-border)] text-[var(--cp-text)]'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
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

      {/* Change Bowler End-of-Over Popup */}
      <ResponsiveDialog
        open={showBowlerModal}
        onClose={() => setShowBowlerModal(false)}
        title={`Over ${inn?.overs.length ?? 0} Complete — Change Bowler`}
      >
        <div className="space-y-3">
          <p className="text-xs text-[var(--cp-text-muted)]">
            Select the bowler for Over {(inn?.overs.length ?? 0) + 1} ({bowlingTeam.name}).
          </p>
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {bowlingTeam.players.map((p) => {
              const stats = inn?.bowlers[p.id];
              const check = inn
                ? validateBowlerSelection(inn, p.id, match.config)
                : { valid: true };
              const isSelected = p.id === bowlerId;
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={!check.valid}
                  onClick={() => {
                    setBowlerId(p.id);
                    setBowlerWarning('');
                    setShowBowlerModal(false);
                  }}
                  className={`w-full min-h-[48px] px-3.5 py-2.5 rounded-lg border text-left flex items-center justify-between gap-2 transition-colors ${
                    !check.valid
                      ? 'opacity-50 cursor-not-allowed bg-[var(--cp-surface-2)] border-[var(--cp-border)]'
                      : isSelected
                        ? 'bg-[var(--cp-primary)]/12 border-[var(--cp-primary)] text-[var(--cp-primary)] cursor-pointer'
                        : 'bg-[var(--cp-surface-2)] border-[var(--cp-border)] hover:border-[var(--cp-primary)] cursor-pointer'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-sm truncate">{p.name}</div>
                    <div className="text-[11px] text-[var(--cp-text-muted)]">
                      {!check.valid ? check.reason : p.bowlingStyle || p.playingRole || 'Bowler'}
                    </div>
                  </div>
                  <div className="text-xs font-mono tabular-nums shrink-0 text-[var(--cp-text)]">
                    {stats
                      ? `${stats.oversDisplay}-${stats.maidens}-${stats.runsConceded}-${stats.wickets}`
                      : '0.0-0-0-0'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </ResponsiveDialog>

      {/* TV Display Sections Configurator */}
      <ResponsiveDialog
        open={showTvDisplayModal}
        onClose={() => setShowTvDisplayModal(false)}
        title="TV Scoreboard Display Sections"
      >
        <div className="space-y-3 text-sm">
          <div className="flex items-center justify-between text-xs text-[var(--cp-text-muted)]">
            <span>Choose which stats appear on the Fullscreen TV Scoreboard.</span>
            <button
              type="button"
              onClick={() => {
                setTvPrefs(DEFAULT_TV_PREFS);
              }}
              className="text-[var(--cp-primary)] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0 ml-2"
            >
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
          </div>
          <div className="divide-y divide-[var(--cp-border)] border border-[var(--cp-border)] rounded-lg bg-[var(--cp-surface-2)]">
            {TV_PREF_LABELS.map((item) => (
              <label
                key={item.key}
                className="flex items-center justify-between px-3.5 py-3 cursor-pointer"
              >
                <span className="font-medium text-xs sm:text-sm">{item.label}</span>
                <input
                  type="checkbox"
                  checked={tvPrefs[item.key]}
                  onChange={() => {
                    const next = { ...tvPrefs, [item.key]: !tvPrefs[item.key] };
                    setTvPrefs(next);
                  }}
                  className="w-4 h-4 accent-[var(--cp-primary)] cursor-pointer"
                />
              </label>
            ))}
          </div>
          <div className="flex gap-2 pt-1">
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              onClick={() => setShowTvDisplayModal(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="flex-1"
              disabled={savingTvPrefs}
              onClick={handleSaveTvPrefs}
            >
              {savingTvPrefs ? 'Saving...' : 'Save TV Settings'}
            </Button>
          </div>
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

            <div className="space-y-1">
              <span className="text-xs font-semibold text-[var(--cp-text-muted)] block">
                Select Bowler (
                {dtConfig.bowlerSelectionAuthority === 'fielding_captain'
                  ? 'Fielding Captain'
                  : 'Batting Team'}
                )
              </span>
              <Select
                ariaLabel="Select Double Trouble bowler"
                value={dtBowlerInput}
                onChange={setDtBowlerInput}
                options={bowlingTeam.players.map((p) => ({
                  value: p.id,
                  label: p.name,
                  sublabel: p.bowlingStyle || p.playingRole,
                }))}
              />
            </div>

            {dtError && (
              <div className="text-xs font-semibold text-[var(--cp-danger)]">{dtError}</div>
            )}

            <Button className="w-full" onClick={handleNominateDoubleTrouble}>
              Lock Nomination & Bowler
            </Button>
          </div>
        </ResponsiveDialog>
      )}

      {/* Edit Player Name Dialog */}
      <ResponsiveDialog
        open={Boolean(renameTarget)}
        onClose={() => setRenameTarget(null)}
        title="Edit Player Name"
      >
        <form onSubmit={handleRenamePlayer} className="space-y-4">
          <label className="block space-y-1.5 text-sm">
            <span className="text-xs font-semibold text-[var(--cp-text-muted)]">
              Player Name
            </span>
            <input
              type="text"
              autoFocus
              value={renameInput}
              onChange={(e) => setRenameInput(e.target.value)}
              placeholder="Enter player name"
              className="w-full min-h-[44px] bg-[var(--cp-surface-2)] border border-[var(--cp-border)] rounded-lg px-3 py-2 text-[var(--cp-text)]"
            />
          </label>
          {renameError && (
            <div className="text-xs font-semibold text-[var(--cp-danger)]">{renameError}</div>
          )}
          <div className="flex gap-2">
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              onClick={() => setRenameTarget(null)}
            >
              Cancel
            </Button>
            <Button type="submit" className="flex-1" disabled={renaming}>
              {renaming ? 'Saving...' : 'Save Name'}
            </Button>
          </div>
        </form>
      </ResponsiveDialog>

      {/* Set Custom Batting Target Dialog */}
      <ResponsiveDialog
        open={showTargetModal}
        onClose={() => setShowTargetModal(false)}
        title={`Set Target — Innings ${activeInnings}`}
      >
        <div className="space-y-4 text-sm">
          <p className="text-xs text-[var(--cp-text-muted)]">
            Override the batting target for this innings (e.g. reduced overs, DLS, or practice chase).
          </p>
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[var(--cp-text-muted)]">Target Runs</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              autoFocus
              value={targetInput}
              onChange={(e) => setTargetInput(e.target.value)}
              placeholder="e.g. 75"
              className="w-full min-h-[44px] bg-[var(--cp-surface-2)] border border-[var(--cp-border)] rounded-lg px-3 py-2 text-[var(--cp-text)] tabular-nums"
            />
          </label>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              disabled={savingTarget}
              onClick={() => handleSaveCustomTarget(null)}
            >
              Reset Auto
            </Button>
            <Button
              type="button"
              className="flex-1"
              disabled={savingTarget || !(Number(targetInput) > 0)}
              onClick={() => handleSaveCustomTarget(Math.max(1, Math.floor(Number(targetInput))))}
            >
              {savingTarget ? 'Saving...' : 'Save Target'}
            </Button>
          </div>
        </div>
      </ResponsiveDialog>
    </div>
  );
}

export function ScorerClient({
  matchId,
  initialMatch,
  initialState,
}: {
  matchId: string;
  initialMatch: MatchRecord | null;
  initialState: MatchState | null;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--cp-bg)] text-[var(--cp-text)] flex items-center justify-center">
          Loading...
        </div>
      }
    >
      <ScorerContent matchId={matchId} initialMatch={initialMatch} initialState={initialState} />
    </Suspense>
  );
}
