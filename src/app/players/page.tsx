'use client';

import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { Player } from '@/types/cricket';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { DeleteConfirmDialog } from '@/components/ui/DeleteConfirmDialog';
import { AdminGuard } from '@/components/AdminGuard';

export default function PlayersPage() {
  return (
    <AdminGuard title="Admin Sign In Required for Players">
      <PlayersContent />
    </AdminGuard>
  );
}

function PlayersContent() {
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [jersey, setJersey] = useState('');
  const [role, setRole] = useState('All-rounder');
  const [deleteTarget, setDeleteTarget] = useState<Player | null>(null);

  const load = async () => {
    try {
      const res = await fetch('/api/players');
      const data = await res.json();
      setPlayers(data.players ?? []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || creating) return;
    setCreating(true);
    try {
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
      await load();
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const res = await fetch(`/api/players/${encodeURIComponent(deleteTarget.id)}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || 'Failed to delete player');
    }
    await load();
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
        <div className="w-44 space-y-1 text-sm">
          <span className="text-xs font-semibold text-[var(--cp-text-muted)] block">Role</span>
          <Select
            ariaLabel="Playing role"
            value={role}
            onChange={setRole}
            options={[
              { value: 'Batter', label: 'Batter' },
              { value: 'Bowler', label: 'Bowler' },
              { value: 'All-rounder', label: 'All-rounder' },
              { value: 'Wicketkeeper', label: 'Wicketkeeper' },
            ]}
          />
        </div>
        <Button type="submit" disabled={creating}>
          <Plus className="w-4 h-4" /> {creating ? 'Adding...' : 'Add Player'}
        </Button>
      </form>

      <div className="cp-card overflow-x-auto">
        <table className="w-full min-w-[520px] text-sm text-left">
          <thead className="bg-[var(--cp-surface-2)] text-xs uppercase text-[var(--cp-text-muted)] border-b border-[var(--cp-border)]">
            <tr>
              <th className="px-4 py-3">#</th>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Batting</th>
              <th className="px-4 py-3">Bowling</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--cp-border)]">
            {loading ? (
              [1, 2, 3, 4].map((i) => (
                <tr key={i}>
                  <td colSpan={6} className="px-4 py-3">
                    <div className="h-5 rounded bg-[var(--cp-surface-2)] animate-pulse" />
                  </td>
                </tr>
              ))
            ) : (
            players.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3 font-mono text-xs text-[var(--cp-text-muted)]">
                  {p.jerseyNumber ?? '—'}
                </td>
                <td className="px-4 py-3 font-semibold">{p.name}</td>
                <td className="px-4 py-3 text-xs">{p.playingRole}</td>
                <td className="px-4 py-3 text-xs text-[var(--cp-text-muted)]">{p.battingStyle}</td>
                <td className="px-4 py-3 text-xs text-[var(--cp-text-muted)]">{p.bowlingStyle}</td>
                <td className="px-4 py-2 text-right">
                  <button
                    type="button"
                    aria-label={`Delete ${p.name}`}
                    onClick={() => setDeleteTarget(p)}
                    className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-lg text-[var(--cp-text-muted)] hover:text-[var(--cp-danger)] hover:bg-[var(--cp-danger)]/10 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))
            )}
          </tbody>
        </table>
      </div>

      <DeleteConfirmDialog
        open={Boolean(deleteTarget)}
        entityType="Player"
        itemName={deleteTarget?.name ?? ''}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
