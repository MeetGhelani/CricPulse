'use client';

import React, { useEffect, useState } from 'react';
import { MapPin, Plus } from 'lucide-react';
import type { Venue } from '@/types/cricket';
import { Button } from '@/components/ui/Button';

export default function VenuesPage() {
  const [venues, setVenues] = useState<Venue[]>([]);
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [surfaceType, setSurfaceType] = useState('AstroTurf');

  const load = () =>
    fetch('/api/venues')
      .then((r) => r.json())
      .then((d) => setVenues(d.venues ?? []));

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await fetch('/api/venues', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, city, surfaceType }),
    });
    setName('');
    setCity('');
    load();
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
        <label className="w-40 space-y-1 text-sm">
          <span className="text-xs font-semibold text-[var(--cp-text-muted)]">Surface</span>
          <select
            value={surfaceType}
            onChange={(e) => setSurfaceType(e.target.value)}
            className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)]"
          >
            <option>AstroTurf</option>
            <option>Natural Turf</option>
            <option>Matting</option>
            <option>Concrete / Box</option>
          </select>
        </label>
        <Button type="submit">
          <Plus className="w-4 h-4" /> Add Venue
        </Button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {venues.map((v) => (
          <div key={v.id} className="cp-card p-4 space-y-1">
            <div className="flex items-center gap-2 font-bold text-[var(--cp-text)]">
              <MapPin className="w-4 h-4 text-[var(--cp-primary)]" />
              {v.name}
            </div>
            <div className="text-xs text-[var(--cp-text-muted)]">
              {v.city || 'Local'} • {v.surfaceType}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
