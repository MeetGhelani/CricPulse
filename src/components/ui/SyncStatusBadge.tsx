'use client';

import React from 'react';
import { AlertTriangle, CheckCircle2, RefreshCw, WifiOff } from 'lucide-react';

interface SyncStatusBadgeProps {
  online: boolean;
  syncing?: boolean;
  pendingCount?: number;
  hasError?: boolean;
  onSyncClick?: () => void;
  compact?: boolean;
}

export function SyncStatusBadge({
  online,
  syncing = false,
  pendingCount = 0,
  hasError = false,
  onSyncClick,
  compact = false,
}: SyncStatusBadgeProps) {
  if (syncing) {
    return (
      <span
        role="status"
        title={`Syncing ${pendingCount} pending...`}
        aria-label={`Syncing ${pendingCount} pending`}
        className="min-h-[40px] inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)] text-[var(--cp-text)] text-xs font-medium whitespace-nowrap"
      >
        <RefreshCw className="w-3.5 h-3.5 animate-spin text-[var(--cp-primary)] shrink-0" />
        <span className={compact ? 'hidden sm:inline' : ''}>
          {compact ? `Syncing (${pendingCount})` : `Syncing ${pendingCount} pending...`}
        </span>
      </span>
    );
  }

  if (!online) {
    return (
      <span
        role="status"
        title={`Offline — scoring locally${pendingCount > 0 ? ` (${pendingCount} queued)` : ''}`}
        aria-label="Offline — scoring locally"
        className="min-h-[40px] inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border border-[var(--cp-warning)]/40 bg-[var(--cp-warning)]/10 text-[var(--cp-warning)] text-xs font-semibold whitespace-nowrap"
      >
        <WifiOff className="w-3.5 h-3.5 shrink-0" />
        <span className={compact ? 'hidden sm:inline' : ''}>
          {compact
            ? `Offline${pendingCount > 0 ? ` (${pendingCount})` : ''}`
            : `Offline — scoring locally${pendingCount > 0 ? ` (${pendingCount} queued)` : ''}`}
        </span>
        {compact && pendingCount > 0 && (
          <span className="sm:hidden text-[11px] font-mono font-bold">{pendingCount}</span>
        )}
      </span>
    );
  }

  if (hasError || pendingCount > 0) {
    return (
      <button
        type="button"
        onClick={onSyncClick}
        title={`${pendingCount} pending sync — Tap to retry`}
        aria-label={`${pendingCount} pending sync — Tap to retry`}
        className="min-h-[40px] inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border border-[var(--cp-warning)]/40 bg-[var(--cp-warning)]/10 text-[var(--cp-warning)] text-xs font-semibold hover:opacity-90 whitespace-nowrap cursor-pointer"
      >
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        <span className={compact ? 'hidden sm:inline' : ''}>
          {pendingCount} pending sync — Tap to retry
        </span>
        {compact && (
          <span className="sm:hidden text-[11px] font-mono font-bold">{pendingCount}</span>
        )}
      </button>
    );
  }

  return (
    <span
      role="status"
      title="Online — synced"
      aria-label="Online — synced"
      className="min-h-[40px] inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border border-[var(--cp-success)]/30 bg-[var(--cp-success)]/10 text-[var(--cp-success)] text-xs font-semibold whitespace-nowrap"
    >
      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
      <span className={compact ? 'hidden sm:inline' : ''}>
        {compact ? 'Synced' : 'Online — synced'}
      </span>
    </span>
  );
}
