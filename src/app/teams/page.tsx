'use client';

import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Users } from 'lucide-react';
import type { Team } from '@/types/cricket';
import { Button } from '@/components/ui/Button';
import { DeleteConfirmDialog } from '@/components/ui/DeleteConfirmDialog';
import { AdminGuard } from '@/components/AdminGuard';

export default function TeamsPage() {
  return (
    <AdminGuard title="Admin Sign In Required for Teams">
      <TeamsContent />
    </AdminGuard>
  );
}

function TeamsContent() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [name, setName] = useState('');
  const [shortName, setShortName] = useState('');
  const [color, setColor] = useState('#C2410C');
  const [deleteTarget, setDeleteTarget] = useState<Team | null>(null);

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

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const res = await fetch(`/api/teams/${encodeURIComponent(deleteTarget.id)}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || 'Failed to delete team');
    }
    await load();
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
        <div className="space-y-1 text-sm">
          <span className="text-xs font-semibold text-[var(--cp-text-muted)] block">Color</span>
          <label className="relative min-h-[44px] px-3 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)] hover:border-[var(--cp-primary)] inline-flex items-center gap-2.5 cursor-pointer transition-colors">
            <span
              className="w-5 h-5 rounded-full border border-black/15 shrink-0"
              style={{ backgroundColor: color }}
            />
            <span className="font-mono text-xs uppercase text-[var(--cp-text)]">{color}</span>
            <input
              type="color"
              aria-label="Team color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
            />
          </label>
        </div>
        <Button type="submit">
          <Plus className="w-4 h-4" /> Add Team
        </Button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {teams.map((t) => (
          <div key={t.id} className="cp-card p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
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
            <button
              type="button"
              aria-label={`Delete ${t.name}`}
              onClick={() => setDeleteTarget(t)}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[var(--cp-text-muted)] hover:text-[var(--cp-danger)] hover:bg-[var(--cp-danger)]/10 transition-colors cursor-pointer shrink-0"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

      <DeleteConfirmDialog
        open={Boolean(deleteTarget)}
        entityType="Team"
        itemName={deleteTarget?.name ?? ''}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
