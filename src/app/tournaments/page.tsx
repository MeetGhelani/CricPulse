'use client';

import React, { useEffect, useState } from 'react';
import { Plus, Trophy } from 'lucide-react';
import type { Tournament } from '@/types/cricket';
import { Button } from '@/components/ui/Button';

export default function TournamentsPage() {
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [name, setName] = useState('');
  const [format, setFormat] = useState<Tournament['format']>('league');

  const load = () =>
    fetch('/api/tournaments')
      .then((r) => r.json())
      .then((d) => setTournaments(d.tournaments ?? []));

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await fetch('/api/tournaments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, format }),
    });
    setName('');
    load();
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--cp-border)] pb-4">
        <h1 className="text-xl sm:text-2xl font-bold text-[var(--cp-text)]">Tournaments</h1>
        <p className="text-sm text-[var(--cp-text-muted)]">
          Create leagues, round-robins, and knockout brackets.
        </p>
      </div>

      <form onSubmit={handleCreate} className="cp-card p-4 flex flex-wrap gap-3 items-end">
        <label className="flex-1 min-w-[200px] space-y-1 text-sm">
          <span className="text-xs font-semibold text-[var(--cp-text-muted)]">
            Tournament Name
          </span>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            placeholder="e.g. Weekend Turf Championship"
            className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)]"
          />
        </label>
        <label className="w-44 space-y-1 text-sm">
          <span className="text-xs font-semibold text-[var(--cp-text-muted)]">Format</span>
          <select
            value={format}
            onChange={(e) => setFormat(e.target.value as Tournament['format'])}
            className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)]"
          >
            <option value="league">League</option>
            <option value="round_robin">Round Robin</option>
            <option value="knockout">Knockout</option>
            <option value="group_knockout">Group + Knockout</option>
          </select>
        </label>
        <Button type="submit">
          <Plus className="w-4 h-4" /> Create Tournament
        </Button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {tournaments.map((t) => (
          <div key={t.id} className="cp-card p-5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Trophy className="w-4 h-4 text-[var(--cp-primary)] shrink-0" />
                <span className="font-bold text-[var(--cp-text)] truncate">{t.name}</span>
              </div>
              <span className="text-[11px] uppercase font-semibold px-2 py-0.5 rounded bg-[var(--cp-surface-2)] text-[var(--cp-text-muted)] shrink-0">
                {t.format.replace(/_/g, ' ')}
              </span>
            </div>
            <div className="text-xs text-[var(--cp-text-muted)]">
              Win: {t.pointsForWin} pts • Tie: {t.pointsForTie} pt • Status: {t.status}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
