'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { MatchRecord, MatchState } from '@/types/cricket';
import { recomputeMatchState } from '@/lib/scoring-engine/engine';
import { getMatchLocal, saveMatchLocal } from '@/lib/offline/idb';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

export interface UseLiveMatchOptions {
  initialMatch?: MatchRecord | null;
  initialState?: MatchState | null;
}

export function useLiveMatch(matchId: string, options?: UseLiveMatchOptions) {
  const initialMatch = options?.initialMatch ?? null;
  const initialState =
    options?.initialState ?? (initialMatch ? recomputeMatchState(initialMatch) : null);

  const [match, setMatch] = useState<MatchRecord | null>(initialMatch);
  const [state, setState] = useState<MatchState | null>(initialState);
  const [loading, setLoading] = useState(!initialMatch);
  const [error, setError] = useState<string | null>(null);
  const hasInitialRef = useRef(Boolean(initialMatch));
  const channelRef = useRef<ReturnType<NonNullable<ReturnType<typeof getSupabaseBrowserClient>>['channel']> | null>(null);

  const fetchLatest = useCallback(async () => {
    try {
      const res = await fetch(`/api/matches/${encodeURIComponent(matchId)}`, {
        cache: 'no-store',
      });
      if (res.ok) {
        const data = await res.json();
        setMatch(data.match);
        setState(data.state);
        setError(null);
        await saveMatchLocal(data.match).catch(() => {});
        return;
      }
      if (res.status === 404) {
        setError('Match not found');
      }
    } catch {
      // Offline fallback to IndexedDB
      const local = await getMatchLocal(matchId).catch(() => undefined);
      if (local) {
        setMatch(local);
        setState(recomputeMatchState(local));
        setError(null);
      } else {
        setError('Offline and match not cached locally');
      }
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  // Persist server-provided initial match to IndexedDB, or show IndexedDB cache immediately if no initialMatch
  useEffect(() => {
    if (initialMatch) {
      saveMatchLocal(initialMatch).catch(() => {});
      return;
    }

    let cancelled = false;
    getMatchLocal(matchId)
      .then((local) => {
        if (cancelled || !local) return;
        setMatch((prev) => prev ?? local);
        setState((prev) => prev ?? recomputeMatchState(local));
        setLoading(false);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [matchId, initialMatch]);

  // Initial network fetch only when not already hydrated from Server Component
  useEffect(() => {
    if (hasInitialRef.current) {
      hasInitialRef.current = false;
      return;
    }
    fetchLatest();
  }, [fetchLatest]);

  // Filtered Supabase Realtime + adaptive fallback polling
  const realtimeMatchUuid =
    match?.id ??
    (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(matchId)
      ? matchId
      : null);

  useEffect(() => {
    const sb = getSupabaseBrowserClient();
    let channel: ReturnType<NonNullable<typeof sb>['channel']> | null = null;

    if (sb && realtimeMatchUuid) {
      const filter = `match_id=eq.${realtimeMatchUuid}`;
      channel = sb
        .channel(`match-${realtimeMatchUuid}`)
        .on('broadcast', { event: 'match_updated' }, (msg) => {
          const payload = msg?.payload as
            | { match?: MatchRecord; state?: MatchState }
            | undefined;
          if (payload?.match && payload?.state) {
            setMatch(payload.match);
            setState(payload.state);
            setError(null);
            saveMatchLocal(payload.match).catch(() => {});
          } else {
            fetchLatest();
          }
        })
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'match_snapshots', filter },
          () => {
            fetchLatest();
          }
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'deliveries', filter },
          () => {
            fetchLatest();
          }
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'match_configurations', filter },
          () => {
            fetchLatest();
          }
        )
        .subscribe();
      channelRef.current = channel;
    }

    const poll = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      fetchLatest();
    }, 3000);

    return () => {
      clearInterval(poll);
      channelRef.current = null;
      if (sb && channel) {
        sb.removeChannel(channel);
      }
    };
  }, [realtimeMatchUuid, fetchLatest]);

  const broadcastUpdate = useCallback(
    (nextMatch?: MatchRecord, nextState?: MatchState) => {
      channelRef.current
        ?.send({
          type: 'broadcast',
          event: 'match_updated',
          payload:
            nextMatch && nextState
              ? { match: nextMatch, state: nextState, ts: Date.now() }
              : { ts: Date.now() },
        })
        .catch(() => {});
    },
    []
  );

  return {
    match,
    state,
    loading,
    error,
    refresh: fetchLatest,
    broadcastUpdate,
    setMatch,
    setState,
  };
}
