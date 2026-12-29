'use client';

import React, { useEffect, useState } from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { ResponsiveDialog } from './ResponsiveDialog';
import { Button } from './Button';

interface DeleteConfirmDialogProps {
  open: boolean;
  entityType: string;
  itemName: string;
  requireToken?: boolean;
  initialToken?: string;
  onClose: () => void;
  onConfirm: (token?: string) => Promise<void>;
}

export function DeleteConfirmDialog({
  open,
  entityType,
  itemName,
  requireToken = false,
  initialToken = '',
  onClose,
  onConfirm,
}: DeleteConfirmDialogProps) {
  const [typedName, setTypedName] = useState('');
  const [typedDelete, setTypedDelete] = useState('');
  const [token, setToken] = useState(initialToken);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setTypedName('');
      setTypedDelete('');
      setToken(initialToken);
      setDeleting(false);
      setError('');
    }
  }, [open, itemName, initialToken]);

  const nameMatches = typedName.trim() === itemName.trim();
  const wordMatches = typedDelete.trim() === 'DELETE';
  const tokenOk = !requireToken || token.trim().length > 0;
  const canDelete = nameMatches && wordMatches && tokenOk && !deleting;

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canDelete) return;
    setDeleting(true);
    setError('');
    try {
      await onConfirm(requireToken ? token.trim() : undefined);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete');
      setDeleting(false);
    }
  };

  return (
    <ResponsiveDialog
      open={open}
      onClose={onClose}
      title={`Permanently Delete ${entityType}`}
    >
      <form onSubmit={handleConfirm} className="space-y-4 text-sm">
        <div className="p-3 rounded-lg bg-[var(--cp-danger)]/10 border border-[var(--cp-danger)]/30 flex items-start gap-2.5 text-xs text-[var(--cp-danger)]">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            This action is <strong>permanent</strong> and cannot be undone. To confirm, type the
            exact {entityType.toLowerCase()} name and the word <strong>DELETE</strong> below.
          </div>
        </div>

        {requireToken && (
          <div className="space-y-1">
            <span className="text-xs font-semibold text-[var(--cp-text-muted)] block">
              Private Scoring Token {initialToken ? '(Detected on this device)' : '(Required)'}
            </span>
            <input
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="cp_score_..."
              autoComplete="off"
              className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)] text-[var(--cp-text)] font-mono focus:outline-none focus:border-[var(--cp-danger)]"
            />
          </div>
        )}

        <div className="space-y-1">
          <span className="text-xs font-semibold text-[var(--cp-text-muted)] block">
            Type <span className="font-mono text-[var(--cp-text)] select-all">{itemName}</span> to
            confirm
          </span>
          <input
            type="text"
            value={typedName}
            onChange={(e) => setTypedName(e.target.value)}
            placeholder={itemName}
            autoComplete="off"
            className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)] text-[var(--cp-text)] focus:outline-none focus:border-[var(--cp-danger)]"
          />
        </div>

        {requireToken && (
          <div className="space-y-1">
            <span className="text-xs font-semibold text-[var(--cp-text-muted)] block">
              Private Scoring Token {initialToken ? '(Detected on this device)' : '(Required)'}
            </span>
            <input
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="cp_score_..."
              autoComplete="off"
              className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)] text-[var(--cp-text)] font-mono focus:outline-none focus:border-[var(--cp-danger)]"
            />
          </div>
        )}

        <div className="space-y-1">
          <span className="text-xs font-semibold text-[var(--cp-text-muted)] block">
            Type <span className="font-mono text-[var(--cp-danger)]">DELETE</span> to confirm
          </span>
          <input
            type="text"
            value={typedDelete}
            onChange={(e) => setTypedDelete(e.target.value)}
            placeholder="DELETE"
            autoComplete="off"
            className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface-2)] text-[var(--cp-text)] font-mono focus:outline-none focus:border-[var(--cp-danger)]"
          />
        </div>

        {error && <div className="text-xs font-semibold text-[var(--cp-danger)]">{error}</div>}

        <div className="flex gap-2 pt-1">
          <Button type="button" variant="outline" className="flex-1" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" className="flex-1" disabled={!canDelete}>
            <Trash2 className="w-4 h-4" />
            {deleting ? 'Deleting...' : 'Delete Permanently'}
          </Button>
        </div>
      </form>
    </ResponsiveDialog>
  );
}
