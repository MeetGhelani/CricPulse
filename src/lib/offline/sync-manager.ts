import {
  getPendingEvents,
  getScoringTokenLocal,
  removePendingEvent,
  updatePendingEvent,
  type PendingSyncEvent,
} from './idb';

export interface SyncResult {
  syncedCount: number;
  failedCount: number;
  remainingCount: number;
}

let isSyncing = false;

export async function flushPendingEvents(matchId?: string): Promise<SyncResult> {
  if (typeof window === 'undefined' || !navigator.onLine || isSyncing) {
    const remaining = await getPendingEvents(matchId).catch(() => []);
    return { syncedCount: 0, failedCount: 0, remainingCount: remaining.length };
  }

  isSyncing = true;
  let syncedCount = 0;
  let failedCount = 0;

  try {
    const events = await getPendingEvents(matchId);
    for (const ev of events) {
      if (!navigator.onLine) break;
      await updatePendingEvent({ ...ev, status: 'syncing' });

      const tokenInfo =
        (await getScoringTokenLocal(ev.matchId)) ??
        (await getScoringTokenLocal(ev.publicId));

      try {
        const res = await fetch(`/api/matches/${encodeURIComponent(ev.publicId)}/deliveries`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(tokenInfo?.token ? { 'x-scoring-token': tokenInfo.token } : {}),
            ...(tokenInfo?.deviceId ? { 'x-device-id': tokenInfo.deviceId } : {}),
          },
          body: JSON.stringify({
            action: ev.action,
            idempotencyKey: ev.idempotencyKey,
            payload: ev.payload,
          }),
        });

        if (res.ok || res.status === 409) {
          // 200/201 committed or 409 duplicate idempotency key already committed
          await removePendingEvent(ev.id);
          syncedCount += 1;
        } else {
          const errBody = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
          await updatePendingEvent({
            ...ev,
            status: 'failed',
            retryCount: ev.retryCount + 1,
            lastError: errBody.error || `HTTP ${res.status}`,
          });
          failedCount += 1;
          // Stop on auth errors so we don't spin
          if (res.status === 401 || res.status === 403) break;
        }
      } catch (err) {
        await updatePendingEvent({
          ...ev,
          status: 'pending',
          retryCount: ev.retryCount + 1,
          lastError: err instanceof Error ? err.message : 'Network error',
        });
        failedCount += 1;
        break;
      }
    }

    const remaining = await getPendingEvents(matchId);
    return { syncedCount, failedCount, remainingCount: remaining.length };
  } finally {
    isSyncing = false;
  }
}

export function registerSyncListeners(onSynced?: (result: SyncResult) => void): () => void {
  if (typeof window === 'undefined') return () => {};

  const handleOnline = async () => {
    const res = await flushPendingEvents();
    onSynced?.(res);
  };

  window.addEventListener('online', handleOnline);
  return () => window.removeEventListener('online', handleOnline);
}
