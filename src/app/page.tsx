import React, { Suspense } from 'react';
import Link from 'next/link';
import { Activity, PlusCircle, Sliders, Trophy, Users, ArrowRight } from 'lucide-react';
import { listMatches, listPresets, listTeams, listTournaments } from '@/lib/server/store';
import { recomputeMatchState } from '@/lib/scoring-engine/engine';
import { AdminOnly } from '@/components/AdminOnly';

async function DashboardContent() {
  const [matches, presets, teams, tournaments] = await Promise.all([
    listMatches(),
    listPresets(),
    listTeams(),
    listTournaments(),
  ]);

  const liveMatches = matches.filter((m) => m.status === 'live' || m.status === 'innings_break');
  const recentMatches = matches.slice(0, 6);

  return (
    <div className="space-y-3.5 sm:space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 border-b border-[var(--cp-border)] pb-3 sm:pb-5">
        <div>
          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] sm:text-[11px] font-bold uppercase tracking-wider bg-[var(--cp-primary)]/12 text-[var(--cp-primary)]">
            Match Control Center
          </span>
          <h1 className="text-lg sm:text-3xl font-bold tracking-tight text-[var(--cp-text)] mt-1 sm:mt-2">
            Cricket Scoring & Management
          </h1>
          <p className="hidden sm:block text-sm text-[var(--cp-text-muted)] mt-1">
            Create custom or preset matches without login. Score offline-first and broadcast live.
          </p>
        </div>
        <AdminOnly>
          <div className="flex flex-row gap-2">
            <Link
              href="/matches/new"
              className="min-h-[40px] sm:min-h-[44px] flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 sm:py-2.5 rounded-lg bg-[var(--cp-primary)] hover:bg-[var(--cp-primary-hover)] text-[var(--cp-primary-fg)] font-semibold text-xs sm:text-sm transition-colors"
            >
              <PlusCircle className="w-4 h-4" />
              Create Match
            </Link>
            <Link
              href="/presets"
              className="min-h-[40px] sm:min-h-[44px] flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 sm:py-2.5 rounded-lg bg-[var(--cp-surface)] border border-[var(--cp-border)] hover:border-[var(--cp-primary)] text-[var(--cp-text)] font-medium text-xs sm:text-sm transition-colors"
            >
              <Sliders className="w-4 h-4" />
              Presets
            </Link>
          </div>
        </AdminOnly>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-4">
        <div className="cp-card px-3 py-2 sm:p-5 flex sm:block items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 sm:justify-between text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-[var(--cp-text-muted)]">
            <Activity className="w-3.5 h-3.5 sm:hidden text-[var(--cp-success)] shrink-0" />
            <span>Live Matches</span>
            <Activity className="hidden sm:block w-4 h-4 text-[var(--cp-success)]" />
          </div>
          <div className="text-lg sm:text-3xl font-bold tabular-nums sm:mt-2 text-[var(--cp-text)]">
            {liveMatches.length}
          </div>
        </div>
        <div className="cp-card px-3 py-2 sm:p-5 flex sm:block items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 sm:justify-between text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-[var(--cp-text-muted)]">
            <Trophy className="w-3.5 h-3.5 sm:hidden text-[var(--cp-primary)] shrink-0" />
            <span>Total Matches</span>
            <Trophy className="hidden sm:block w-4 h-4 text-[var(--cp-primary)]" />
          </div>
          <div className="text-lg sm:text-3xl font-bold tabular-nums sm:mt-2 text-[var(--cp-text)]">
            {matches.length}
          </div>
        </div>
        <div className="cp-card px-3 py-2 sm:p-5 flex sm:block items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 sm:justify-between text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-[var(--cp-text-muted)]">
            <Users className="w-3.5 h-3.5 sm:hidden text-[var(--cp-text)] shrink-0" />
            <span>Teams</span>
            <Users className="hidden sm:block w-4 h-4 text-[var(--cp-text)]" />
          </div>
          <div className="text-lg sm:text-3xl font-bold tabular-nums sm:mt-2 text-[var(--cp-text)]">
            {teams.length}
          </div>
        </div>
        <div className="cp-card px-3 py-2 sm:p-5 flex sm:block items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 sm:justify-between text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-[var(--cp-text-muted)]">
            <Sliders className="w-3.5 h-3.5 sm:hidden text-[var(--cp-text-muted)] shrink-0" />
            <span>Presets</span>
            <Sliders className="hidden sm:block w-4 h-4 text-[var(--cp-text-muted)]" />
          </div>
          <div className="text-lg sm:text-3xl font-bold tabular-nums sm:mt-2 text-[var(--cp-text)]">
            {presets.length}{' '}
            <span className="hidden sm:inline text-xs font-normal text-[var(--cp-text-muted)]">
              / {tournaments.length} tourn.
            </span>
          </div>
        </div>
      </div>

      {/* Live & Recent Matches */}
      <section className="space-y-2.5 sm:space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base sm:text-lg font-bold text-[var(--cp-text)]">Matches</h2>
          <Link
            href="/matches"
            className="text-sm font-semibold text-[var(--cp-primary)] hover:underline inline-flex items-center gap-1"
          >
            View all <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {recentMatches.length === 0 ? (
          <div className="cp-card p-8 text-center space-y-3">
            <p className="text-[var(--cp-text)] font-semibold">No matches created yet</p>
            <p className="text-sm text-[var(--cp-text-muted)] max-w-md mx-auto">
              Start a T20, Box Cricket, Tennis Ball, or completely custom match in seconds — no login required.
            </p>
            <Link
              href="/matches/new"
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--cp-primary)] text-[var(--cp-primary-fg)] text-sm font-semibold"
            >
              <PlusCircle className="w-4 h-4" />
              Create Your First Match
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            {recentMatches.map((m) => {
              const state = m.snapshotState ?? recomputeMatchState(m);
              const inn1 = state.innings[1];
              const inn2 = state.innings[2];
              return (
                <div key={m.id} className="cp-card p-3 sm:p-5 flex flex-col justify-between gap-2.5 sm:gap-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-[var(--cp-text-muted)]">{m.publicId}</span>
                      <span
                        className={`px-2 py-0.5 rounded font-semibold uppercase text-[10px] sm:text-[11px] ${
                          state.status === 'live'
                            ? 'bg-[var(--cp-success)]/15 text-[var(--cp-success)]'
                            : state.status === 'completed'
                              ? 'bg-[var(--cp-surface-2)] text-[var(--cp-text-muted)]'
                              : 'bg-[var(--cp-primary)]/15 text-[var(--cp-primary)]'
                        }`}
                      >
                        {state.status}
                      </span>
                    </div>
                    <h3 className="font-bold text-sm sm:text-base text-[var(--cp-text)] mt-1 sm:mt-2">{m.name}</h3>
                    <p className="text-[11px] sm:text-xs text-[var(--cp-text-muted)]">
                      {m.config.formatLabel || 'Custom'} • {m.config.oversPerInnings ?? '∞'} overs (
                      {m.config.ballsPerOver}b/ov)
                    </p>

                    <div className="mt-2 sm:mt-3 space-y-1 sm:space-y-1.5 text-xs sm:text-sm">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold truncate pr-2">{m.teams.A.name}</span>
                        <span className="font-mono font-bold tabular-nums shrink-0">
                          {inn1 && inn1.battingSide === 'A'
                            ? `${inn1.totalRuns}/${inn1.totalWickets} (${inn1.oversDisplay})`
                            : inn2 && inn2.battingSide === 'A'
                              ? `${inn2.totalRuns}/${inn2.totalWickets} (${inn2.oversDisplay})`
                              : '—'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="font-semibold truncate pr-2">{m.teams.B.name}</span>
                        <span className="font-mono font-bold tabular-nums shrink-0">
                          {inn1 && inn1.battingSide === 'B'
                            ? `${inn1.totalRuns}/${inn1.totalWickets} (${inn1.oversDisplay})`
                            : inn2 && inn2.battingSide === 'B'
                              ? `${inn2.totalRuns}/${inn2.totalWickets} (${inn2.oversDisplay})`
                              : '—'}
                        </span>
                      </div>
                    </div>

                    {state.resultSummary && (
                      <p className="mt-2 text-xs font-semibold text-[var(--cp-success)]">
                        {state.resultSummary}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-2 sm:pt-3 border-t border-[var(--cp-border)] text-xs font-semibold">
                    <Link
                      href={`/matches/${m.publicId}`}
                      className="min-h-[38px] flex-1 inline-flex items-center justify-center rounded-lg bg-[var(--cp-surface-2)] text-[var(--cp-text)]"
                    >
                      Live
                    </Link>
                    <Link
                      href={`/matches/${m.publicId}/scorecard`}
                      className="min-h-[38px] flex-1 inline-flex items-center justify-center rounded-lg bg-[var(--cp-surface-2)] text-[var(--cp-text)]"
                    >
                      Card
                    </Link>
                    <AdminOnly>
                      <Link
                        href={`/matches/${m.publicId}/score`}
                        className="min-h-[38px] flex-1 inline-flex items-center justify-center rounded-lg bg-[var(--cp-primary)] text-[var(--cp-primary-fg)]"
                      >
                        Score
                      </Link>
                    </AdminOnly>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Presets Quick Grid */}
      <section className="space-y-2.5 sm:space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base sm:text-lg font-bold text-[var(--cp-text)]">Match Presets</h2>
          <Link
            href="/presets"
            className="text-xs sm:text-sm font-semibold text-[var(--cp-primary)] hover:underline"
          >
            Customize all presets
          </Link>
        </div>
        <div className="flex overflow-x-auto gap-2.5 pb-1 sm:pb-0 sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-3">
          {presets.slice(0, 6).map((p) => (
            <Link
              key={p.id}
              href={`/matches/new?preset=${encodeURIComponent(p.id)}`}
              className="cp-card p-3 sm:p-4 min-w-[165px] sm:min-w-0 shrink-0 hover:border-[var(--cp-primary)] transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-xs sm:text-base text-[var(--cp-text)] truncate">{p.name}</span>
                <span className="text-[10px] sm:text-[11px] uppercase font-semibold px-1.5 sm:px-2 py-0.5 rounded bg-[var(--cp-surface-2)] text-[var(--cp-text-muted)] shrink-0">
                  {p.config.oversPerInnings ?? '∞'} ov
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-[var(--cp-text-muted)] mt-1 line-clamp-2">
                {p.description}
              </p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-sm text-[var(--cp-text-muted)]">Loading dashboard...</div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
