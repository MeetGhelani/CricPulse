'use client';

import React, { useEffect, useState } from 'react';
import { Check, Monitor, Moon, Palette, Sun } from 'lucide-react';
import { useTheme } from './ThemeProvider';

export function ThemeSwitcher({ compact = false }: { compact?: boolean }) {
  const { preference, theme, setPreference, themes } = useTheme();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const lightThemes = themes.filter((t) => t.mode === 'light');
  const darkThemes = themes.filter((t) => t.mode === 'dark');

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Switch theme"
        className="min-h-[40px] flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface)] hover:bg-[var(--cp-surface-2)] text-xs font-medium text-[var(--cp-text)] transition-colors cursor-pointer"
      >
        <span className="flex items-center gap-2">
          {!mounted ? (
            <Palette className="w-3.5 h-3.5 text-[var(--cp-primary)]" />
          ) : theme.mode === 'light' ? (
            <Sun className="w-3.5 h-3.5 text-[var(--cp-primary)]" />
          ) : (
            <Moon className="w-3.5 h-3.5 text-[var(--cp-primary)]" />
          )}
          {!compact && (
            <span className="truncate max-w-[120px]">
              {mounted ? theme.name : 'Theme'}
            </span>
          )}
        </span>
        {!compact && <Palette className="w-3.5 h-3.5 text-[var(--cp-text-muted)]" />}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full mt-2 w-64 rounded-xl border border-[var(--cp-border)] bg-[var(--cp-surface)] shadow-lg p-3 z-50 space-y-3">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--cp-text-muted)] mb-1.5 flex items-center gap-1">
                <Sun className="w-3 h-3" /> Light Themes
              </div>
              <div className="space-y-1">
                {lightThemes.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setPreference(t.id);
                      setOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      preference === t.id
                        ? 'bg-[var(--cp-primary)] text-[var(--cp-primary-fg)]'
                        : 'hover:bg-[var(--cp-surface-2)] text-[var(--cp-text)]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/15"
                        style={{ backgroundColor: t.swatch.primary }}
                      />
                      {t.name}
                    </span>
                    {preference === t.id && <Check className="w-3.5 h-3.5" />}
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-[var(--cp-border)] pt-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--cp-text-muted)] mb-1.5 flex items-center gap-1">
                <Moon className="w-3 h-3" /> Dark Themes
              </div>
              <div className="space-y-1">
                {darkThemes.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setPreference(t.id);
                      setOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      preference === t.id
                        ? 'bg-[var(--cp-primary)] text-[var(--cp-primary-fg)]'
                        : 'hover:bg-[var(--cp-surface-2)] text-[var(--cp-text)]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-white/20"
                        style={{ backgroundColor: t.swatch.bg }}
                      />
                      {t.name}
                    </span>
                    {preference === t.id && <Check className="w-3.5 h-3.5" />}
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-[var(--cp-border)] pt-2">
              <button
                type="button"
                onClick={() => {
                  setPreference('system');
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  preference === 'system'
                    ? 'bg-[var(--cp-primary)] text-[var(--cp-primary-fg)]'
                    : 'hover:bg-[var(--cp-surface-2)] text-[var(--cp-text)]'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Monitor className="w-3.5 h-3.5" />
                  System Default
                </span>
                {preference === 'system' && <Check className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
