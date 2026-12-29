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
        className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)] text-[var(--cp-text)] text-xs font-medium whitespace-nowrap"
      >
        <RefreshCw className="w-3.5 h-3.5 animate-spin text-[var(--cp-primary)]" />
        <span>{compact ? `Syncing (${pendingCount})` : `Syncing ${pendingCount} pending...`}</span>
      </span>
    );
  }

  if (!online) {
    return (
      <span
        role="status"
        className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--cp-warning)]/40 bg-[var(--cp-warning)]/10 text-[var(--cp-warning)] text-xs font-semibold whitespace-nowrap"
      >
        <WifiOff className="w-3.5 h-3.5 shrink-0" />
        <span>
          {compact
            ? `Offline${pendingCount > 0 ? ` (${pendingCount})` : ''}`
            : `Offline — scoring locally${pendingCount > 0 ? ` (${pendingCount} queued)` : ''}`}
        </span>
      </span>
    );
  }

  if (hasError || pendingCount > 0) {
    return (
      <button
        type="button"
        onClick={onSyncClick}
        className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--cp-warning)]/40 bg-[var(--cp-warning)]/10 text-[var(--cp-warning)] text-xs font-semibold hover:opacity-90 whitespace-nowrap cursor-pointer"
      >
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        <span>{pendingCount} pending sync — Tap to retry</span>
      </button>
    );
  }

  return (
    <span
      role="status"
      className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--cp-success)]/30 bg-[var(--cp-success)]/10 text-[var(--cp-success)] text-xs font-semibold whitespace-nowrap"
    >
      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
      <span>{compact ? 'Synced' : 'Online — synced'}</span>
    </span>
  );
}
