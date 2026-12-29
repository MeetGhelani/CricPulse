import React, { Suspense } from 'react';
import Link from 'next/link';
import { PlusCircle } from 'lucide-react';
import { listMatches } from '@/lib/server/store';
import { recomputeMatchState } from '@/lib/scoring-engine/engine';
import { AdminOnly } from '@/components/AdminOnly';

async function MatchesContent() {
  const matches = await listMatches();

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--cp-border)] pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[var(--cp-text)]">
            Live & Scheduled Matches
          </h1>
          <p className="text-sm text-[var(--cp-text-muted)]">
            Public live scoreboards and scorer entry points.
          </p>
        </div>
        <AdminOnly>
          <Link
            href="/matches/new"
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[var(--cp-primary)] text-[var(--cp-primary-fg)] font-bold text-sm"
          >
            <PlusCircle className="w-4 h-4" /> New Match
          </Link>
        </AdminOnly>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {matches.map((m) => {
          const state = m.snapshotState ?? recomputeMatchState(m);
          return (
            <div key={m.id} className="cp-card p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-[var(--cp-text-muted)]">{m.publicId}</span>
                  <span className="uppercase font-bold text-[var(--cp-success)]">
                    {state.status}
                  </span>
                </div>
                <h2 className="font-bold text-lg text-[var(--cp-text)] mt-1">{m.name}</h2>
                <p className="text-xs text-[var(--cp-text-muted)]">
                  {m.venueName || 'Venue TBD'} • {m.config.formatLabel || 'Custom'}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 text-xs font-semibold">
                <Link
                  href={`/matches/${m.publicId}`}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[var(--cp-surface-2)] text-[var(--cp-text)] inline-flex items-center justify-center"
                >
                  Live Board
                </Link>
                <Link
                  href={`/matches/${m.publicId}/scorecard`}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[var(--cp-surface-2)] text-[var(--cp-text)] inline-flex items-center justify-center"
                >
                  Scorecard
                </Link>
                <Link
                  href={`/matches/${m.publicId}/fullscreen`}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[var(--cp-surface-2)] text-[var(--cp-text)] inline-flex items-center justify-center"
                >
                  TV Display
                </Link>
                <AdminOnly>
                  <Link
                    href={`/matches/${m.publicId}/score`}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[var(--cp-primary)] text-[var(--cp-primary-fg)] sm:ml-auto inline-flex items-center justify-center"
                  >
                    Score Match
                  </Link>
                </AdminOnly>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function MatchesPage() {
  return (
    <Suspense
      fallback={<div className="p-8 text-sm text-[var(--cp-text-muted)]">Loading matches...</div>}
    >
      <MatchesContent />
    </Suspense>
  );
}
