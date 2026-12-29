'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Plus, Trash2, Trophy, Users } from 'lucide-react';
import type { MatchPreset, Tournament, Venue } from '@/types/cricket';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { DeleteConfirmDialog } from '@/components/ui/DeleteConfirmDialog';
import { AdminOnly } from '@/components/AdminOnly';

export default function TournamentsPage() {
  return <TournamentsContent />;
}

function TournamentsContent() {
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [presets, setPresets] = useState<MatchPreset[]>([]);
  const [venues, setVenues] = useState<Venue[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [format, setFormat] = useState<Tournament['format']>('league');
  const [venueName, setVenueName] = useState('');
  const [defaultPresetId, setDefaultPresetId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Tournament | null>(null);

  const load = async () => {
    try {
      const [trRes, pRes, vRes] = await Promise.all([
        fetch('/api/tournaments'),
        fetch('/api/presets'),
        fetch('/api/venues'),
      ]);
      const [trData, pData, vData] = await Promise.all([trRes.json(), pRes.json(), vRes.json()]);
      setTournaments(trData.tournaments ?? []);
      setPresets(pData.presets ?? []);
      setVenues(vData.venues ?? []);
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
      await fetch('/api/tournaments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          format,
          venueName: venueName || undefined,
          defaultPresetId: defaultPresetId || undefined,
          startDate: startDate || undefined,
        }),
      });
      setName('');
      setStartDate('');
      await load();
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const res = await fetch(`/api/tournaments/${encodeURIComponent(deleteTarget.id)}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || 'Failed to delete tournament');
    }
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--cp-border)] pb-4">
        <h1 className="text-xl sm:text-2xl font-bold text-[var(--cp-text)]">Tournaments</h1>
        <p className="text-sm text-[var(--cp-text-muted)]">
          Create leagues, round-robins, and knockout brackets.
        </p>
      </div>

      <AdminOnly>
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
        <div className="w-44 space-y-1 text-sm">
          <span className="text-xs font-semibold text-[var(--cp-text-muted)] block">Format</span>
          <Select
            ariaLabel="Tournament format"
            value={format}
            onChange={(v) => setFormat(v as Tournament['format'])}
            options={[
              { value: 'league', label: 'League' },
              { value: 'round_robin', label: 'Round Robin' },
              { value: 'knockout', label: 'Knockout' },
              { value: 'group_knockout', label: 'Group + Knockout' },
            ]}
          />
        </div>
        <div className="w-44 space-y-1 text-sm">
          <span className="text-xs font-semibold text-[var(--cp-text-muted)] block">
            Default Preset
          </span>
          <Select
            ariaLabel="Default match preset"
            value={defaultPresetId}
            onChange={setDefaultPresetId}
            placeholder="Any / Custom"
            options={[
              { value: '', label: 'Any / Custom' },
              ...presets.map((p) => ({ value: p.id, label: p.name })),
            ]}
          />
        </div>
        <div className="w-44 space-y-1 text-sm">
          <span className="text-xs font-semibold text-[var(--cp-text-muted)] block">
            Default Venue
          </span>
          <Select
            ariaLabel="Default venue"
            value={venueName}
            onChange={setVenueName}
            placeholder="Optional venue"
            options={[
              { value: '', label: 'Optional venue' },
              ...venues.map((v) => ({ value: v.name, label: v.name })),
            ]}
          />
        </div>
        <label className="w-40 space-y-1 text-sm">
          <span className="text-xs font-semibold text-[var(--cp-text-muted)]">Start Date</span>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)] text-sm"
          />
        </label>
        <Button type="submit" disabled={creating}>
          <Plus className="w-4 h-4" /> {creating ? 'Creating...' : 'Create Tournament'}
        </Button>
      </form>
      </AdminOnly>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((i) => (
            <div key={i} className="cp-card p-5 h-32 animate-pulse bg-[var(--cp-surface-2)]" />
          ))}
        </div>
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {tournaments.map((t) => (
          <div key={t.id} className="cp-card p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <Trophy className="w-4 h-4 text-[var(--cp-primary)] shrink-0" />
                  <Link
                    href={`/tournaments/${t.id}`}
                    className="font-bold text-[var(--cp-text)] hover:text-[var(--cp-primary)] truncate"
                  >
                    {t.name}
                  </Link>
                  <span className="text-[11px] uppercase font-semibold px-2 py-0.5 rounded bg-[var(--cp-surface-2)] text-[var(--cp-text-muted)] shrink-0">
                    {t.format.replace(/_/g, ' ')}
                  </span>
                </div>
                <div className="text-xs text-[var(--cp-text-muted)] flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3 h-3" /> {t.teamIds.length} teams
                  </span>
                  {t.venueName && <span>• {t.venueName}</span>}
                  <span>• Win {t.pointsForWin} pts</span>
                </div>
              </div>
              <AdminOnly>
                <button
                  type="button"
                  aria-label={`Delete ${t.name}`}
                  onClick={() => setDeleteTarget(t)}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[var(--cp-text-muted)] hover:text-[var(--cp-danger)] hover:bg-[var(--cp-danger)]/10 transition-colors cursor-pointer shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </AdminOnly>
            </div>
            <div className="pt-2 border-t border-[var(--cp-border)] flex justify-end">
              <Link
                href={`/tournaments/${t.id}`}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--cp-primary)] text-[var(--cp-primary-fg)] text-xs font-semibold hover:bg-[var(--cp-primary-hover)] transition-colors"
              >
                View & Manage <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        ))}
      </div>
      )}

      <DeleteConfirmDialog
        open={Boolean(deleteTarget)}
        entityType="Tournament"
        itemName={deleteTarget?.name ?? ''}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
