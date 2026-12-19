'use client';

import React, { useEffect, useState } from 'react';
import { Plus, Users } from 'lucide-react';
import type { Team } from '@/types/cricket';
import { Button } from '@/components/ui/Button';

export default function TeamsPage() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [name, setName] = useState('');
  const [shortName, setShortName] = useState('');
  const [color, setColor] = useState('#2563EB');

  const load = async () => {
    const res = await fetch('/api/teams');
    const data = await res.json();
    setTeams(data.teams ?? []);
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await fetch('/api/teams', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, shortName: shortName || name.slice(0, 3), primaryColor: color }),
    });
    setName('');
    setShortName('');
    load();
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--cp-border)] pb-4">
        <h1 className="text-xl sm:text-2xl font-bold text-[var(--cp-text)]">Teams Management</h1>
        <p className="text-sm text-[var(--cp-text-muted)]">
          Create reusable teams with rosters and colors.
        </p>
      </div>

      <form onSubmit={handleCreate} className="cp-card p-4 flex flex-wrap gap-3 items-end">
        <label className="flex-1 min-w-[180px] space-y-1 text-sm">
          <span className="text-xs font-semibold text-[var(--cp-text-muted)]">Team Name</span>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Mumbai Mavericks"
            required
            className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)]"
          />
        </label>
        <label className="w-28 space-y-1 text-sm">
          <span className="text-xs font-semibold text-[var(--cp-text-muted)]">Short Tag</span>
          <input
            type="text"
            value={shortName}
            onChange={(e) => setShortName(e.target.value.toUpperCase().slice(0, 5))}
            placeholder="MMV"
            className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)] font-mono uppercase"
          />
        </label>
        <label className="space-y-1 text-sm">
          <span className="text-xs font-semibold text-[var(--cp-text-muted)]">Color</span>
          <input
            type="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            className="h-[44px] w-12 rounded-lg border border-[var(--cp-border)] cursor-pointer"
          />
        </label>
        <Button type="submit">
          <Plus className="w-4 h-4" /> Add Team
        </Button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {teams.map((t) => (
          <div key={t.id} className="cp-card p-4 flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-lg flex items-center justify-center text-white font-bold text-xs shrink-0"
              style={{ backgroundColor: t.primaryColor || 'var(--cp-primary)' }}
            >
              {t.shortName}
            </div>
            <div className="min-w-0">
              <div className="font-bold text-[var(--cp-text)] truncate">{t.name}</div>
              <div className="text-xs text-[var(--cp-text-muted)] flex items-center gap-1">
                <Users className="w-3 h-3" /> {t.players?.length ?? 0} players
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
