'use client';

import { useCallback, useEffect, useState } from 'react';
import type { MatchRecord, MatchState } from '@/types/cricket';
import { recomputeMatchState } from '@/lib/scoring-engine/engine';
import { getMatchLocal, saveMatchLocal } from '@/lib/offline/idb';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

export function useLiveMatch(matchId: string) {
  const [match, setMatch] = useState<MatchRecord | null>(null);
  const [state, setState] = useState<MatchState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

  useEffect(() => {
    fetchLatest();

    const sb = getSupabaseBrowserClient();
    let channel: ReturnType<NonNullable<typeof sb>['channel']> | null = null;
    if (sb) {
      channel = sb
        .channel(`match-${matchId}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'match_snapshots' },
          () => {
            fetchLatest();
          }
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'deliveries' },
          () => {
            fetchLatest();
          }
        )
        .subscribe();
    }

    const poll = setInterval(fetchLatest, 3000);
    return () => {
      clearInterval(poll);
      if (sb && channel) {
        sb.removeChannel(channel);
      }
    };
  }, [matchId, fetchLatest]);

  return { match, state, loading, error, refresh: fetchLatest, setMatch, setState };
}
