'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Copy, Plus, Save, Trash2, ArrowRight } from 'lucide-react';
import type { MatchPreset } from '@/types/cricket';
import { MatchConfigEditor } from '@/components/MatchConfigEditor';
import { createBaseConfig } from '@/lib/presets/default-presets';
import { Button } from '@/components/ui/Button';
import { AdminGuard } from '@/components/AdminGuard';

export default function PresetsPage() {
  return (
    <AdminGuard title="Admin Sign In Required for Presets">
      <PresetsContent />
    </AdminGuard>
  );
}

function PresetsContent() {
  const [presets, setPresets] = useState<MatchPreset[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<MatchPreset | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  const loadPresets = async () => {
    try {
      const res = await fetch('/api/presets');
      const data = await res.json();
      setPresets(data.presets ?? []);
      if (!selected && data.presets?.length) {
        selectPreset(data.presets[0]);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPresets();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectPreset = (p: MatchPreset) => {
    setSelected(structuredClone(p));
    setName(p.name);
    setDescription(p.description);
    setMessage('');
  };

  const handleSaveChanges = async () => {
    if (!selected) return;
    setSaving(true);
    setMessage('');
    if (selected.isDefault) {
      const res = await fetch('/api/presets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: `${name} (Custom)`,
          category: 'custom',
          description,
          config: selected.config,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        await loadPresets();
        selectPreset(data.preset);
        setMessage('Saved as a new custom preset.');
      }
    } else {
      const res = await fetch(`/api/presets/${selected.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, description, config: selected.config }),
      });
      if (res.ok) {
        await loadPresets();
        setMessage('Custom preset updated.');
      }
    }
    setSaving(false);
  };

  const handleCreateBlank = async () => {
    const res = await fetch('/api/presets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'New Custom Preset',
        category: 'custom',
        description: 'Custom match configuration',
        config: createBaseConfig({ formatLabel: 'Custom' }),
      }),
    });
    if (res.ok) {
      const data = await res.json();
      await loadPresets();
      selectPreset(data.preset);
    }
  };

  const handleDuplicate = async () => {
    if (!selected) return;
    const res = await fetch('/api/presets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: `${selected.name} Copy`,
        category: 'custom',
        description: selected.description,
        config: selected.config,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      await loadPresets();
      selectPreset(data.preset);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/presets/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setSelected(null);
      await loadPresets();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[var(--cp-border)] pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[var(--cp-text)]">Match Presets</h1>
          <p className="text-sm text-[var(--cp-text-muted)]">
            Customize default formats or create reusable custom rule templates.
          </p>
        </div>
        <Button onClick={handleCreateBlank}>
          <Plus className="w-4 h-4" /> New Custom Preset
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-2">
          {loading ? (
            [1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-16 rounded-lg bg-[var(--cp-surface-2)] animate-pulse" />
            ))
          ) : (
          presets.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => selectPreset(p)}
              className={`w-full text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
                selected?.id === p.id
                  ? 'bg-[var(--cp-primary)] text-[var(--cp-primary-fg)] border-transparent'
                  : 'bg-[var(--cp-surface)] text-[var(--cp-text)] border-[var(--cp-border)] hover:border-[var(--cp-primary)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-sm">{p.name}</span>
                <span
                  className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded ${
                    selected?.id === p.id
                      ? 'bg-black/15 text-current'
                      : 'bg-[var(--cp-surface-2)] text-[var(--cp-text-muted)]'
                  }`}
                >
                  {p.isDefault ? 'Default' : 'Custom'}
                </span>
              </div>
              <div className="text-xs opacity-80 mt-1">
                {p.config.oversPerInnings ?? '∞'} ov • {p.config.ballsPerOver} b/ov •{' '}
                {p.config.playersPerTeam} players
              </div>
            </button>
          ))
          )}
        </div>

        <div className="lg:col-span-8 space-y-4">
          {selected && (
            <>
              <div className="cp-card p-4 sm:p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex-1 space-y-2">
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full min-h-[42px] text-base font-bold px-3 py-1.5 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)]"
                    />
                    <input
                      type="text"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Preset description..."
                      className="w-full min-h-[38px] text-xs px-3 py-1.5 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)] text-[var(--cp-text-muted)]"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={handleDuplicate}>
                      <Copy className="w-3.5 h-3.5" /> Duplicate
                    </Button>
                    {!selected.isDefault && (
                      <Button size="sm" variant="danger" onClick={() => handleDelete(selected.id)}>
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </Button>
                    )}
                    <Button size="sm" onClick={handleSaveChanges} disabled={saving}>
                      <Save className="w-3.5 h-3.5" />
                      {selected.isDefault ? 'Save as Custom' : 'Save'}
                    </Button>
                    <Link
                      href={`/matches/new?preset=${encodeURIComponent(selected.id)}`}
                      className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--cp-surface-2)] border border-[var(--cp-border)] text-xs font-semibold"
                    >
                      Use Preset <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
                {message && (
                  <p className="text-xs font-semibold text-[var(--cp-success)]">{message}</p>
                )}
              </div>

              <MatchConfigEditor
                config={selected.config}
                onChange={(cfg) => setSelected({ ...selected, config: cfg })}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
