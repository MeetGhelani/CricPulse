'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Search } from 'lucide-react';
import type { MatchRecord, Tournament } from '@/types/cricket';
import { Select } from '@/components/ui/Select';

function formatTeamScores(m: MatchRecord): string {
  const snap = m.snapshotState;
  if (!snap) return m.resultSummary || m.status;
  const inn1 = snap.innings[1];
  const inn2 = snap.innings[2];
  const parts: string[] = [];
  if (inn1) {
    const tName = m.teams[inn1.battingSide].shortName;
    parts.push(`${tName} ${inn1.totalRuns}/${inn1.totalWickets} (${inn1.oversDisplay})`);
  }
  if (inn2 && (inn2.legalBalls > 0 || inn2.totalRuns > 0)) {
    const tName = m.teams[inn2.battingSide].shortName;
    parts.push(`${tName} ${inn2.totalRuns}/${inn2.totalWickets} (${inn2.oversDisplay})`);
  }
  return parts.length > 0 ? parts.join(' vs ') : m.resultSummary || m.status;
}

export default function HistoryPage() {
  const [matches, setMatches] = useState<MatchRecord[]>([]);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [tournamentFilter, setTournamentFilter] = useState('all');

  useEffect(() => {
    Promise.all([
      fetch('/api/matches').then((r) => r.json()),
      fetch('/api/tournaments').then((r) => r.json()),
    ])
      .then(([mData, tData]) => {
        setMatches(mData.matches ?? []);
        setTournaments(tData.tournaments ?? []);
      })
      .catch(() => {});
  }, []);

  const filtered = matches.filter((m) => {
    const matchesQuery =
      m.name.toLowerCase().includes(query.toLowerCase()) ||
      m.teams.A.name.toLowerCase().includes(query.toLowerCase()) ||
      m.teams.B.name.toLowerCase().includes(query.toLowerCase()) ||
      m.publicId.toLowerCase().includes(query.toLowerCase());
    const matchesStatus = statusFilter === 'all' || m.status === statusFilter;
    const matchesTournament =
      tournamentFilter === 'all'
        ? true
        : tournamentFilter === 'independent'
          ? !m.tournamentId
          : m.tournamentId === tournamentFilter;
    return matchesQuery && matchesStatus && matchesTournament;
  });

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--cp-border)] pb-4">
        <h1 className="text-xl sm:text-2xl font-bold text-[var(--cp-text)]">Match History</h1>
        <p className="text-sm text-[var(--cp-text-muted)]">
          Search historical matches, view scorecards and results.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-3.5 text-[var(--cp-text-muted)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by match name, team, or ID..."
            className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface)] text-sm"
          />
        </div>
        <Select
          ariaLabel="Filter by tournament"
          value={tournamentFilter}
          onChange={setTournamentFilter}
          className="sm:w-52"
          options={[
            { value: 'all', label: 'All Matches' },
            { value: 'independent', label: 'Single Matches Only' },
            ...tournaments.map((t) => ({ value: t.id, label: t.name })),
          ]}
        />
        <Select
          ariaLabel="Filter by match status"
          value={statusFilter}
          onChange={setStatusFilter}
          className="sm:w-44"
          options={[
            { value: 'all', label: 'All Statuses' },
            { value: 'live', label: 'Live' },
            { value: 'completed', label: 'Completed' },
            { value: 'scheduled', label: 'Scheduled' },
          ]}
        />
      </div>

      {/* Mobile Cards */}
      <div className="grid grid-cols-1 gap-3 md:hidden">
        {filtered.map((m) => (
          <div key={m.id} className="cp-card p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono text-[var(--cp-text-muted)]">{m.publicId}</span>
              <span className="uppercase font-semibold text-[var(--cp-primary)]">
                {m.config.formatLabel || 'Custom'}
              </span>
            </div>
            <div className="font-bold text-[var(--cp-text)]">{m.name}</div>
            <div className="text-xs font-mono text-[var(--cp-text)]">{formatTeamScores(m)}</div>
            {m.resultSummary && (
              <div className="text-xs font-semibold text-[var(--cp-success)]">{m.resultSummary}</div>
            )}
            <div className="flex gap-2 pt-2 border-t border-[var(--cp-border)] text-xs font-semibold">
              <Link
                href={`/matches/${m.publicId}/scorecard`}
                className="min-h-[38px] flex-1 inline-flex items-center justify-center rounded-lg bg-[var(--cp-surface-2)] text-[var(--cp-text)]"
              >
                Scorecard
              </Link>
              <Link
                href={`/matches/${m.publicId}`}
                className="min-h-[38px] flex-1 inline-flex items-center justify-center rounded-lg bg-[var(--cp-primary)] text-[var(--cp-primary-fg)]"
              >
                Live Board
              </Link>
            </div>
          </div>
        ))}
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block cp-card overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-[var(--cp-surface-2)] text-xs uppercase text-[var(--cp-text-muted)] border-b border-[var(--cp-border)]">
            <tr>
              <th className="px-4 py-3">ID</th>
              <th className="px-4 py-3">Match</th>
              <th className="px-4 py-3">Format</th>
              <th className="px-4 py-3">Status / Result</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--cp-border)]">
            {filtered.map((m) => (
              <tr key={m.id}>
                <td className="px-4 py-3 font-mono text-xs text-[var(--cp-text-muted)]">
                  {m.publicId}
                </td>
                <td className="px-4 py-3 font-semibold">{m.name}</td>
                <td className="px-4 py-3 text-xs">{m.config.formatLabel || 'Custom'}</td>
                <td className="px-4 py-3 text-xs">
                  <div className="font-mono text-[var(--cp-text)]">{formatTeamScores(m)}</div>
                  {m.resultSummary && (
                    <div className="text-[11px] font-semibold text-[var(--cp-success)]">
                      {m.resultSummary}
                    </div>
                  )}
                </td>
                <td className="px-4 py-3 text-right space-x-3 text-xs font-semibold">
                  <Link
                    href={`/matches/${m.publicId}/scorecard`}
                    className="text-[var(--cp-primary)] hover:underline"
                  >
                    Scorecard
                  </Link>
                  <Link
                    href={`/matches/${m.publicId}`}
                    className="text-[var(--cp-text)] hover:underline"
                  >
                    Live
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
