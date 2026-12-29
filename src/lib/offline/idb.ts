import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  DeliveryEvent,
  DoubleTroubleNomination,
  MatchPreset,
  MatchRecord,
  Player,
  Team,
  Tournament,
  Venue,
} from '@/types/cricket';

export interface PendingSyncEvent {
  id: string;
  matchId: string;
  publicId: string;
  action: 'record_delivery' | 'void_delivery' | 'edit_delivery' | 'nominate_double_trouble';
  payload:
    | DeliveryEvent
    | DoubleTroubleNomination
    | { deliveryId: string; reason?: string; updated?: Partial<DeliveryEvent> };
  sequenceNo: number;
  idempotencyKey: string;
  status: 'pending' | 'syncing' | 'failed';
  retryCount: number;
  lastError?: string;
  createdAt: string;
}

interface CricPulseDB extends DBSchema {
  matches: {
    key: string;
    value: MatchRecord;
  };
  pending_events: {
    key: string;
    value: PendingSyncEvent;
    indexes: { 'by-match': string; 'by-seq': number };
  };
  presets: {
    key: string;
    value: MatchPreset;
  };
  teams: {
    key: string;
    value: Team;
  };
  players: {
    key: string;
    value: Player;
  };
  venues: {
    key: string;
    value: Venue;
  };
  tournaments: {
    key: string;
    value: Tournament;
  };
  scoring_tokens: {
    key: string; // matchId or publicId
    value: { matchKey: string; token: string; deviceId: string; updatedAt: string };
  };
}

let dbPromise: Promise<IDBPDatabase<CricPulseDB>> | null = null;

export function getDB(): Promise<IDBPDatabase<CricPulseDB>> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('IndexedDB is only available in the browser'));
  }
  if (!dbPromise) {
    dbPromise = openDB<CricPulseDB>('cricpulse-offline-db', 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('matches')) {
          db.createObjectStore('matches', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('pending_events')) {
          const store = db.createObjectStore('pending_events', { keyPath: 'id' });
          store.createIndex('by-match', 'matchId');
          store.createIndex('by-seq', 'sequenceNo');
        }
        if (!db.objectStoreNames.contains('presets')) {
          db.createObjectStore('presets', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('teams')) {
          db.createObjectStore('teams', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('players')) {
          db.createObjectStore('players', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('venues')) {
          db.createObjectStore('venues', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('tournaments')) {
          db.createObjectStore('tournaments', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('scoring_tokens')) {
          db.createObjectStore('scoring_tokens', { keyPath: 'matchKey' });
        }
      },
    });
  }
  return dbPromise;
}

export async function saveMatchLocal(match: MatchRecord): Promise<void> {
  const db = await getDB();
  await db.put('matches', match);
}

export async function getMatchLocal(matchIdOrPublicId: string): Promise<MatchRecord | undefined> {
  const db = await getDB();
  const direct = await db.get('matches', matchIdOrPublicId);
  if (direct) return direct;
  const all = await db.getAll('matches');
  return all.find((m) => m.publicId === matchIdOrPublicId);
}

export async function getAllMatchesLocal(): Promise<MatchRecord[]> {
  const db = await getDB();
  const list = await db.getAll('matches');
  return list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function deleteMatchLocal(matchId: string, publicId?: string): Promise<void> {
  const db = await getDB();
  await db.delete('matches', matchId);
  await db.delete('scoring_tokens', matchId);
  if (publicId) {
    await db.delete('scoring_tokens', publicId);
  }
  const pending = await db.getAllFromIndex('pending_events', 'by-match', matchId);
  for (const ev of pending) {
    await db.delete('pending_events', ev.id);
  }
}

export async function enqueuePendingEvent(event: PendingSyncEvent): Promise<void> {
  const db = await getDB();
  await db.put('pending_events', event);
}

export async function getPendingEvents(matchId?: string): Promise<PendingSyncEvent[]> {
  const db = await getDB();
  const all = matchId
    ? await db.getAllFromIndex('pending_events', 'by-match', matchId)
    : await db.getAll('pending_events');
  return all.sort((a, b) => a.sequenceNo - b.sequenceNo);
}

export async function removePendingEvent(eventId: string): Promise<void> {
  const db = await getDB();
  await db.delete('pending_events', eventId);
}

export async function updatePendingEvent(event: PendingSyncEvent): Promise<void> {
  const db = await getDB();
  await db.put('pending_events', event);
}

export async function saveScoringTokenLocal(
  matchKey: string,
  token: string,
  deviceId: string
): Promise<void> {
  const db = await getDB();
  await db.put('scoring_tokens', {
    matchKey,
    token,
    deviceId,
    updatedAt: new Date().toISOString(),
  });
}

export async function getScoringTokenLocal(
  matchKey: string
): Promise<{ token: string; deviceId: string } | null> {
  const db = await getDB();
  const rec = await db.get('scoring_tokens', matchKey);
  return rec ? { token: rec.token, deviceId: rec.deviceId } : null;
}

export function getOrCreateDeviceId(): string {
  if (typeof window === 'undefined') return 'server';
  const key = 'cricpulse_device_id';
  let id = window.localStorage.getItem(key);
  if (!id) {
    id = `dev-${crypto.randomUUID()}`;
    window.localStorage.setItem(key, id);
  }
  return id;
}
