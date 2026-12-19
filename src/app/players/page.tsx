'use client';

import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import type { Player } from '@/types/cricket';
import { Button } from '@/components/ui/Button';

export default function PlayersPage() {
  const [players, setPlayers] = useState<Player[]>([]);
  const [name, setName] = useState('');
  const [jersey, setJersey] = useState('');
  const [role, setRole] = useState('All-rounder');

  const load = async () => {
    const res = await fetch('/api/players');
    const data = await res.json();
    setPlayers(data.players ?? []);
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await fetch('/api/players', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        jerseyNumber: jersey ? Number(jersey) : null,
        playingRole: role,
      }),
    });
    setName('');
    setJersey('');
    load();
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--cp-border)] pb-4">
        <h1 className="text-xl sm:text-2xl font-bold text-[var(--cp-text)]">Players Registry</h1>
        <p className="text-sm text-[var(--cp-text-muted)]">
          Reusable player profiles across teams and matches.
        </p>
      </div>

      <form onSubmit={handleCreate} className="cp-card p-4 flex flex-wrap gap-3 items-end">
        <label className="flex-1 min-w-[180px] space-y-1 text-sm">
          <span className="text-xs font-semibold text-[var(--cp-text-muted)]">Player Name</span>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            placeholder="e.g. Virat Sharma"
            className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)]"
          />
        </label>
        <label className="w-24 space-y-1 text-sm">
          <span className="text-xs font-semibold text-[var(--cp-text-muted)]">Jersey #</span>
          <input
            type="number"
            value={jersey}
            onChange={(e) => setJersey(e.target.value)}
            placeholder="18"
            className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)] tabular-nums"
          />
        </label>
        <label className="w-40 space-y-1 text-sm">
          <span className="text-xs font-semibold text-[var(--cp-text-muted)]">Role</span>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)]"
          >
            <option>Batter</option>
            <option>Bowler</option>
            <option>All-rounder</option>
            <option>Wicketkeeper</option>
          </select>
        </label>
        <Button type="submit">
          <Plus className="w-4 h-4" /> Add Player
        </Button>
      </form>

      <div className="cp-card overflow-x-auto">
        <table className="w-full min-w-[480px] text-sm text-left">
          <thead className="bg-[var(--cp-surface-2)] text-xs uppercase text-[var(--cp-text-muted)] border-b border-[var(--cp-border)]">
            <tr>
              <th className="px-4 py-3">#</th>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Batting</th>
              <th className="px-4 py-3">Bowling</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--cp-border)]">
            {players.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3 font-mono text-xs text-[var(--cp-text-muted)]">
                  {p.jerseyNumber ?? '—'}
                </td>
                <td className="px-4 py-3 font-semibold">{p.name}</td>
                <td className="px-4 py-3 text-xs">{p.playingRole}</td>
                <td className="px-4 py-3 text-xs text-[var(--cp-text-muted)]">{p.battingStyle}</td>
                <td className="px-4 py-3 text-xs text-[var(--cp-text-muted)]">{p.bowlingStyle}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
