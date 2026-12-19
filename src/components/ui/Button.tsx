import React from 'react';
import { clsx } from 'clsx';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--cp-primary)] hover:bg-[var(--cp-primary-hover)] text-[var(--cp-primary-fg)] border border-transparent',
  secondary:
    'bg-[var(--cp-surface-2)] hover:opacity-90 text-[var(--cp-text)] border border-[var(--cp-border)]',
  outline:
    'bg-[var(--cp-surface)] hover:bg-[var(--cp-surface-2)] text-[var(--cp-text)] border border-[var(--cp-border)]',
  ghost:
    'bg-transparent hover:bg-[var(--cp-surface-2)] text-[var(--cp-text)] border border-transparent',
  danger:
    'bg-[var(--cp-danger)] hover:opacity-90 text-white border border-transparent',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[38px] px-3 py-1.5 text-xs',
  md: 'min-h-[44px] px-4 py-2 text-sm',
  lg: 'min-h-[52px] px-5 py-3 text-base',
};

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      className={clsx(
        'inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cp-primary)] disabled:opacity-50 disabled:pointer-events-none cursor-pointer',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className
      )}
    >
      {children}
    </button>
  );
}
