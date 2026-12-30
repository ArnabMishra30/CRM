'use client';

import { useId } from 'react';
import { cn } from '@/lib/cn';

export interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label?: string;
  hint?: string;
  disabled?: boolean;
  id?: string;
  className?: string;
}

/** Accessible toggle switch (role=switch) driven by the design tokens. */
export function Switch({ checked, onCheckedChange, label, hint, disabled, id, className }: SwitchProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <div className={cn('flex items-start gap-3', disabled && 'opacity-60', className)}>
      <button
        type="button"
        role="switch"
        id={fieldId}
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onCheckedChange(!checked)}
        className={cn(
          'focus-ring relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200',
          checked ? 'bg-primary shadow-neu-pressed' : 'bg-surface-sunken shadow-neu-inset',
          disabled && 'cursor-not-allowed',
        )}
      >
        <span
          aria-hidden
          className={cn(
            'inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-sm transition-transform duration-200',
            checked ? 'translate-x-5' : 'translate-x-1',
          )}
        />
      </button>
      {(label || hint) && (
        <label htmlFor={fieldId} className="flex cursor-pointer flex-col">
          {label && <span className="text-base text-ink">{label}</span>}
          {hint && <span className="text-xs text-ink-subtle">{hint}</span>}
        </label>
      )}
    </div>
  );
}
