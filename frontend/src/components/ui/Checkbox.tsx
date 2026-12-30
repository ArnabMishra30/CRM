'use client';

import { forwardRef, useId } from 'react';
import type { InputHTMLAttributes } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: string;
  hint?: string;
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { label, hint, id, className, disabled, ...rest },
  ref,
) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <label
      htmlFor={fieldId}
      className={cn('flex cursor-pointer items-start gap-2.5', disabled && 'cursor-not-allowed opacity-60', className)}
    >
      <span className="relative mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center">
        <input
          ref={ref}
          id={fieldId}
          type="checkbox"
          disabled={disabled}
          className="peer absolute inset-0 h-full w-full cursor-pointer appearance-none rounded-[6px] focus-ring"
          {...rest}
        />
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-[6px] bg-surface-sunken shadow-neu-pressed transition-colors peer-checked:bg-primary peer-checked:shadow-none"
        />
        <Check
          aria-hidden
          className="pointer-events-none relative h-3.5 w-3.5 scale-0 text-white transition-transform peer-checked:scale-100"
          strokeWidth={3}
        />
      </span>
      {(label || hint) && (
        <span className="flex flex-col">
          {label && <span className="text-base text-ink">{label}</span>}
          {hint && <span className="text-xs text-ink-subtle">{hint}</span>}
        </span>
      )}
    </label>
  );
});
