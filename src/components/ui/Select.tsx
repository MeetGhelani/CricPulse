'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  sublabel?: string;
}

interface SelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
}

export function Select({
  value,
  onChange,
  options,
  placeholder = 'Select...',
  ariaLabel,
  className = '',
}: SelectProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, [open]);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((v) => !v)}
        className={`w-full min-h-[42px] px-3 py-2 rounded-lg border text-sm font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer bg-[var(--cp-surface-2)] text-[var(--cp-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cp-primary)]/60 ${
          open ? 'border-[var(--cp-primary)]/60' : 'border-[var(--cp-border)] hover:border-[var(--cp-primary)]/40'
        }`}
      >
        <span className="truncate">{selected ? selected.label : placeholder}</span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 text-[var(--cp-text-muted)] transition-transform duration-150 ${
            open ? 'rotate-180 text-[var(--cp-primary)]' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 right-0 top-full mt-1.5 z-40 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface)] shadow-xl max-h-60 overflow-y-auto py-1"
        >
          {options.length === 0 ? (
            <div className="px-3 py-2 text-xs text-[var(--cp-text-muted)]">No options</div>
          ) : (
            options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full min-h-[40px] px-3 py-2 text-left text-sm flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--cp-primary)]/15 text-[var(--cp-text)] font-semibold'
                      : 'text-[var(--cp-text)] hover:bg-[var(--cp-surface-2)]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate">{opt.label}</div>
                    {opt.sublabel && (
                      <div className="text-[11px] text-[var(--cp-text-muted)] truncate">
                        {opt.sublabel}
                      </div>
                    )}
                  </div>
                  {isSelected && <Check className="w-4 h-4 shrink-0 text-[var(--cp-text)]" />}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
