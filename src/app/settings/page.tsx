'use client';

import React, { useEffect, useState } from 'react';
import { Check, Monitor, Moon, RefreshCw, Sun } from 'lucide-react';
import { getPendingEvents, type PendingSyncEvent } from '@/lib/offline/idb';
import { flushPendingEvents } from '@/lib/offline/sync-manager';
import { useTheme } from '@/components/ThemeProvider';
import { Button } from '@/components/ui/Button';
import { AdminGuard } from '@/components/AdminGuard';

export default function SettingsPage() {
  return (
    <AdminGuard title="Admin Sign In Required for Settings">
      <SettingsContent />
    </AdminGuard>
  );
}

function SettingsContent() {
  const { preference, setPreference, themes } = useTheme();
  const [pending, setPending] = useState<PendingSyncEvent[]>([]);
  const [syncing, setSyncing] = useState(false);

  const loadPending = () => {
    getPendingEvents().then(setPending).catch(() => {});
  };

  useEffect(() => {
    loadPending();
  }, []);

  const handleSyncNow = async () => {
    setSyncing(true);
    await flushPendingEvents();
    loadPending();
    setSyncing(false);
  };

  const lightThemes = themes.filter((t) => t.mode === 'light');
  const darkThemes = themes.filter((t) => t.mode === 'dark');

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="border-b border-[var(--cp-border)] pb-4">
        <h1 className="text-xl sm:text-2xl font-bold text-[var(--cp-text)]">
          Settings & Appearance
        </h1>
        <p className="text-sm text-[var(--cp-text-muted)]">
          Choose between 3 Light Themes, 3 Dark Themes, or System Default.
        </p>
      </div>

      {/* Theme Gallery */}
      <div className="cp-card p-5 sm:p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-bold text-base text-[var(--cp-text)]">Theme Selection</h2>
            <p className="text-xs text-[var(--cp-text-muted)]">
              Changes apply immediately without refreshing and persist across sessions.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPreference('system')}
            className={`min-h-[40px] inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
              preference === 'system'
                ? 'bg-[var(--cp-primary)] text-[var(--cp-primary-fg)] border-transparent'
                : 'bg-[var(--cp-surface-2)] text-[var(--cp-text)] border-[var(--cp-border)]'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            System Default
          </button>
        </div>

        <div className="space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-[var(--cp-text-muted)] flex items-center gap-1.5">
            <Sun className="w-3.5 h-3.5 text-[var(--cp-primary)]" /> Light Themes
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {lightThemes.map((t) => {
              const active = preference === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setPreference(t.id)}
                  className={`text-left p-4 rounded-lg border transition-colors cursor-pointer ${
                    active
                      ? 'border-[var(--cp-primary)] ring-2 ring-[var(--cp-primary)]/25 bg-[var(--cp-surface-2)]'
                      : 'border-[var(--cp-border)] bg-[var(--cp-surface)] hover:border-[var(--cp-primary)]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-4 h-4 rounded-full border border-black/15"
                        style={{ backgroundColor: t.swatch.bg }}
                      />
                      <span
                        className="w-4 h-4 rounded-full border border-black/15 -ml-2.5"
                        style={{ backgroundColor: t.swatch.primary }}
                      />
                      <span className="font-bold text-sm text-[var(--cp-text)]">{t.name}</span>
                    </div>
                    {active && <Check className="w-4 h-4 text-[var(--cp-primary)]" />}
                  </div>
                  <p className="text-xs text-[var(--cp-text-muted)] mt-2">{t.description}</p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-3 pt-3 border-t border-[var(--cp-border)]">
          <div className="text-xs font-bold uppercase tracking-wider text-[var(--cp-text-muted)] flex items-center gap-1.5">
            <Moon className="w-3.5 h-3.5 text-[var(--cp-primary)]" /> Dark Themes
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {darkThemes.map((t) => {
              const active = preference === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setPreference(t.id)}
                  className={`text-left p-4 rounded-lg border transition-colors cursor-pointer ${
                    active
                      ? 'border-[var(--cp-primary)] ring-2 ring-[var(--cp-primary)]/25 bg-[var(--cp-surface-2)]'
                      : 'border-[var(--cp-border)] bg-[var(--cp-surface)] hover:border-[var(--cp-primary)]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-4 h-4 rounded-full border border-white/20"
                        style={{ backgroundColor: t.swatch.bg }}
                      />
                      <span
                        className="w-4 h-4 rounded-full border border-white/20 -ml-2.5"
                        style={{ backgroundColor: t.swatch.primary }}
                      />
                      <span className="font-bold text-sm text-[var(--cp-text)]">{t.name}</span>
                    </div>
                    {active && <Check className="w-4 h-4 text-[var(--cp-primary)]" />}
                  </div>
                  <p className="text-xs text-[var(--cp-text-muted)] mt-2">{t.description}</p>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Offline Sync Queue */}
      <div className="cp-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-bold text-[var(--cp-text)]">Offline Synchronization Queue</h2>
            <p className="text-xs text-[var(--cp-text-muted)]">
              Pending deliveries are stored in IndexedDB and synced automatically when online.
            </p>
          </div>
          <Button size="sm" onClick={handleSyncNow} disabled={syncing}>
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            Sync Now ({pending.length})
          </Button>
        </div>

        {pending.length === 0 ? (
          <div className="p-3.5 rounded-lg bg-[var(--cp-surface-2)] text-xs text-[var(--cp-success)] font-semibold">
            All local scoring events are synchronized.
          </div>
        ) : (
          <div className="divide-y divide-[var(--cp-border)] border border-[var(--cp-border)] rounded-lg">
            {pending.map((ev) => (
              <div key={ev.id} className="p-3 flex items-center justify-between text-xs">
                <div>
                  <span className="font-mono font-bold">{ev.publicId}</span> • {ev.action} (seq #
                  {ev.sequenceNo})
                  {ev.lastError && <div className="text-[var(--cp-danger)]">{ev.lastError}</div>}
                </div>
                <span className="uppercase font-semibold px-2 py-0.5 rounded bg-[var(--cp-warning)]/15 text-[var(--cp-warning)]">
                  {ev.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
