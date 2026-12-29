'use client';

import React, { useEffect, useState } from 'react';
import { Check, Plus, Search, Trash2, UserPlus, Users } from 'lucide-react';
import type { Player, Team } from '@/types/cricket';
import { Button } from '@/components/ui/Button';
import { ResponsiveDialog } from '@/components/ui/ResponsiveDialog';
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
  const [allPlayers, setAllPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [shortName, setShortName] = useState('');
  const [color, setColor] = useState('#C2410C');
  const [deleteTarget, setDeleteTarget] = useState<Team | null>(null);
  const [rosterTeamId, setRosterTeamId] = useState<string | null>(null);
  const [playerSearch, setPlayerSearch] = useState('');
  const [newPlayerName, setNewPlayerName] = useState('');
  const [rosterBusy, setRosterBusy] = useState(false);
  const [togglingIds, setTogglingIds] = useState<Record<string, boolean>>({});

  const load = async () => {
    try {
      const [tRes, pRes] = await Promise.all([fetch('/api/teams'), fetch('/api/players')]);
      const [tData, pData] = await Promise.all([tRes.json(), pRes.json()]);
      setTeams(tData.teams ?? []);
      setAllPlayers(pData.players ?? []);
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
      await fetch('/api/teams', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, shortName: shortName || name.slice(0, 3), primaryColor: color }),
      });
      setName('');
      setShortName('');
      await load();
    } finally {
      setCreating(false);
    }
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

  const handleTogglePlayer = async (team: Team, player: Player, isMember: boolean) => {
    setTogglingIds((prev) => ({ ...prev, [player.id]: true }));
    // Optimistic update so ticking checkboxes feels instant
    setTeams((prev) =>
      prev.map((t) => {
        if (t.id !== team.id) return t;
        const current = t.players ?? [];
        return {
          ...t,
          players: isMember
            ? current.filter((p) => p.id !== player.id)
            : [...current, player],
        };
      })
    );
    try {
      await fetch(`/api/teams/${encodeURIComponent(team.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: isMember ? 'remove_player' : 'add_player',
          playerId: player.id,
        }),
      });
    } finally {
      setTogglingIds((prev) => {
        const next = { ...prev };
        delete next[player.id];
        return next;
      });
    }
  };

  const handleToggleRole = async (
    team: Team,
    playerId: string,
    roleKey: 'isCaptain' | 'isWicketkeeper',
    nextVal: boolean
  ) => {
    setTeams((prev) =>
      prev.map((t) => {
        if (t.id !== team.id) return t;
        return {
          ...t,
          players: (t.players ?? []).map((p) =>
            p.id === playerId ? { ...p, [roleKey]: nextVal } : p
          ),
        };
      })
    );
    await fetch(`/api/teams/${encodeURIComponent(team.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'update_roles',
        playerId,
        [roleKey]: nextVal,
      }),
    });
  };

  const handleCreateAndAddPlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rosterTeamId || !newPlayerName.trim()) return;
    setRosterBusy(true);
    try {
      const pRes = await fetch('/api/players', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newPlayerName.trim(), playingRole: 'All-rounder' }),
      });
      const pData = await pRes.json().catch(() => ({}));
      const createdId = pData.player?.id;
      if (createdId) {
        await fetch(`/api/teams/${encodeURIComponent(rosterTeamId)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'add_player', playerId: createdId }),
        });
      }
      setNewPlayerName('');
      await load();
    } finally {
      setRosterBusy(false);
    }
  };

  const rosterTeam = teams.find((t) => t.id === rosterTeamId) ?? null;
  const rosterPlayerIds = new Set((rosterTeam?.players ?? []).map((p) => p.id));
  const query = playerSearch.trim().toLowerCase();
  const filteredPlayers = allPlayers.filter((p) => {
    if (!query) return true;
    return (
      p.name.toLowerCase().includes(query) ||
      (p.playingRole ?? '').toLowerCase().includes(query) ||
      String(p.jerseyNumber ?? '').includes(query)
    );
  });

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
        <Button type="submit" disabled={creating}>
          <Plus className="w-4 h-4" /> {creating ? 'Adding...' : 'Add Team'}
        </Button>
      </form>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="cp-card p-4 h-24 animate-pulse bg-[var(--cp-surface-2)]" />
          ))}
        </div>
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {teams.map((t) => (
          <div key={t.id} className="cp-card p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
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
              <div className="flex items-center gap-1 shrink-0">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setRosterTeamId(t.id);
                    setPlayerSearch('');
                    setNewPlayerName('');
                  }}
                >
                  <UserPlus className="w-3.5 h-3.5" /> Players
                </Button>
                <button
                  type="button"
                  aria-label={`Delete ${t.name}`}
                  onClick={() => setDeleteTarget(t)}
                  className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-[var(--cp-text-muted)] hover:text-[var(--cp-danger)] hover:bg-[var(--cp-danger)]/10 transition-colors cursor-pointer shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {(t.players?.length ?? 0) > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[var(--cp-border)]">
                {(t.players ?? []).slice(0, 8).map((p) => (
                  <span
                    key={p.id}
                    className="px-2 py-0.5 rounded bg-[var(--cp-surface-2)] text-[11px] font-medium text-[var(--cp-text)]"
                  >
                    {p.name}
                  </span>
                ))}
                {(t.players?.length ?? 0) > 8 && (
                  <span className="px-2 py-0.5 rounded bg-[var(--cp-surface-2)] text-[11px] text-[var(--cp-text-muted)]">
                    +{(t.players?.length ?? 0) - 8} more
                  </span>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
      )}

      <ResponsiveDialog
        open={Boolean(rosterTeam)}
        onClose={() => setRosterTeamId(null)}
        title={rosterTeam ? `${rosterTeam.name} — Roster` : 'Team Roster'}
      >
        {rosterTeam && (
          <div className="space-y-3.5 text-sm">
            {/* Search input + selected count */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--cp-text-muted)]">
                  Search & Tick Players
                </span>
                <span className="font-bold text-[var(--cp-primary)]">
                  {rosterTeam.players?.length ?? 0} selected
                </span>
              </div>
              <div className="relative">
                <Search className="w-4 h-4 text-[var(--cp-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={playerSearch}
                  onChange={(e) => setPlayerSearch(e.target.value)}
                  placeholder="Search by name, role, or jersey #..."
                  className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)] text-[var(--cp-text)]"
                />
              </div>
            </div>

            {/* Searchable checkbox checklist */}
            <div className="divide-y divide-[var(--cp-border)] border border-[var(--cp-border)] rounded-lg bg-[var(--cp-surface-2)] max-h-64 overflow-y-auto">
              {filteredPlayers.length === 0 ? (
                <div className="p-3 text-xs text-[var(--cp-text-muted)] text-center">
                  No matching players found.
                </div>
              ) : (
                filteredPlayers.map((p) => {
                  const member = (rosterTeam.players ?? []).find((m) => m.id === p.id);
                  const checked = Boolean(member);
                  const busy = Boolean(togglingIds[p.id]);
                  return (
                    <div
                      key={p.id}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 transition-colors ${
                        checked
                          ? 'bg-[var(--cp-primary)]/10'
                          : 'hover:bg-[var(--cp-surface)]'
                      }`}
                    >
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleTogglePlayer(rosterTeam, p, checked)}
                        className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <span
                          className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                            checked
                              ? 'bg-[var(--cp-primary)] border-[var(--cp-primary)] text-[var(--cp-primary-fg)]'
                              : 'border-[var(--cp-border)] bg-[var(--cp-surface)]'
                          }`}
                        >
                          {checked && <Check className="w-3.5 h-3.5" />}
                        </span>
                        <div className="min-w-0">
                          <div className="font-semibold text-xs sm:text-sm text-[var(--cp-text)] truncate">
                            {p.name}
                          </div>
                          <div className="text-[11px] text-[var(--cp-text-muted)] truncate">
                            {p.playingRole || 'Player'}
                            {p.jerseyNumber != null ? ` • #${p.jerseyNumber}` : ''}
                          </div>
                        </div>
                      </button>
                      {checked && member && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              handleToggleRole(rosterTeam, p.id, 'isCaptain', !member.isCaptain)
                            }
                            title="Captain"
                            className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer border ${
                              member.isCaptain
                                ? 'bg-[var(--cp-primary)] text-[var(--cp-primary-fg)] border-transparent'
                                : 'bg-[var(--cp-surface)] text-[var(--cp-text-muted)] border-[var(--cp-border)]'
                            }`}
                          >
                            C
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleToggleRole(
                                rosterTeam,
                                p.id,
                                'isWicketkeeper',
                                !member.isWicketkeeper
                              )
                            }
                            title="Wicketkeeper"
                            className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer border ${
                              member.isWicketkeeper
                                ? 'bg-[var(--cp-primary)] text-[var(--cp-primary-fg)] border-transparent'
                                : 'bg-[var(--cp-surface)] text-[var(--cp-text-muted)] border-[var(--cp-border)]'
                            }`}
                          >
                            WK
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Or create & add new player */}
            <form onSubmit={handleCreateAndAddPlayer} className="space-y-1.5 pt-1 border-t border-[var(--cp-border)]">
              <span className="text-xs font-semibold text-[var(--cp-text-muted)] block">
                Or Create & Add New Player
              </span>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newPlayerName}
                  onChange={(e) => setNewPlayerName(e.target.value)}
                  placeholder="Enter new player name..."
                  className="flex-1 min-h-[42px] px-3 py-2 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)] text-[var(--cp-text)]"
                />
                <Button type="submit" variant="secondary" disabled={!newPlayerName.trim() || rosterBusy}>
                  <Plus className="w-4 h-4" /> Create
                </Button>
              </div>
            </form>

            <Button type="button" className="w-full" onClick={() => setRosterTeamId(null)}>
              Done
            </Button>
          </div>
        )}
      </ResponsiveDialog>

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
