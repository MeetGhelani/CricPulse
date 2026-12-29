'use client';

import React, { useEffect, useState } from 'react';
import { MapPin, Plus, Trash2 } from 'lucide-react';
import type { Venue } from '@/types/cricket';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { DeleteConfirmDialog } from '@/components/ui/DeleteConfirmDialog';
import { AdminGuard } from '@/components/AdminGuard';

export default function VenuesPage() {
  return (
    <AdminGuard title="Admin Sign In Required for Venues">
      <VenuesContent />
    </AdminGuard>
  );
}

function VenuesContent() {
  const [venues, setVenues] = useState<Venue[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [surfaceType, setSurfaceType] = useState('AstroTurf');
  const [deleteTarget, setDeleteTarget] = useState<Venue | null>(null);

  const load = async () => {
    try {
      const r = await fetch('/api/venues');
      const d = await r.json();
      setVenues(d.venues ?? []);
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
      await fetch('/api/venues', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, city, surfaceType }),
      });
      setName('');
      setCity('');
      await load();
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const res = await fetch(`/api/venues/${encodeURIComponent(deleteTarget.id)}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || 'Failed to delete venue');
    }
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--cp-border)] pb-4">
        <h1 className="text-xl sm:text-2xl font-bold text-[var(--cp-text)]">
          Venues & Turf Grounds
        </h1>
        <p className="text-sm text-[var(--cp-text-muted)]">
          Manage stadiums, local grounds, and indoor turf arenas.
        </p>
      </div>

      <form onSubmit={handleCreate} className="cp-card p-4 flex flex-wrap gap-3 items-end">
        <label className="flex-1 min-w-[180px] space-y-1 text-sm">
          <span className="text-xs font-semibold text-[var(--cp-text-muted)]">Venue Name</span>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            placeholder="e.g. Skyline Box Arena"
            className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)]"
          />
        </label>
        <label className="w-40 space-y-1 text-sm">
          <span className="text-xs font-semibold text-[var(--cp-text-muted)]">City</span>
          <input
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="City"
            className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)]"
          />
        </label>
        <div className="w-44 space-y-1 text-sm">
          <span className="text-xs font-semibold text-[var(--cp-text-muted)] block">Surface</span>
          <Select
            ariaLabel="Surface type"
            value={surfaceType}
            onChange={setSurfaceType}
            options={[
              { value: 'AstroTurf', label: 'AstroTurf' },
              { value: 'Natural Turf', label: 'Natural Turf' },
              { value: 'Matting', label: 'Matting' },
              { value: 'Concrete / Box', label: 'Concrete / Box' },
            ]}
          />
        </div>
        <Button type="submit" disabled={creating}>
          <Plus className="w-4 h-4" /> {creating ? 'Adding...' : 'Add Venue'}
        </Button>
      </form>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="cp-card p-4 h-20 animate-pulse bg-[var(--cp-surface-2)]" />
          ))}
        </div>
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {venues.map((v) => (
          <div key={v.id} className="cp-card p-4 flex items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 font-bold text-[var(--cp-text)]">
                <MapPin className="w-4 h-4 text-[var(--cp-primary)] shrink-0" />
                <span className="truncate">{v.name}</span>
              </div>
              <div className="text-xs text-[var(--cp-text-muted)]">
                {v.city || 'Local'} • {v.surfaceType}
              </div>
            </div>
            <button
              type="button"
              aria-label={`Delete ${v.name}`}
              onClick={() => setDeleteTarget(v)}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[var(--cp-text-muted)] hover:text-[var(--cp-danger)] hover:bg-[var(--cp-danger)]/10 transition-colors cursor-pointer shrink-0"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
      )}

      <DeleteConfirmDialog
        open={Boolean(deleteTarget)}
        entityType="Venue"
        itemName={deleteTarget?.name ?? ''}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
