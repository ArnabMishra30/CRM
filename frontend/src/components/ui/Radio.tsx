'use client';

import { forwardRef, useId } from 'react';
import type { InputHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export interface RadioProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: string;
  hint?: string;
}

export const Radio = forwardRef<HTMLInputElement, RadioProps>(function Radio(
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
          type="radio"
          disabled={disabled}
          className="peer absolute inset-0 h-full w-full cursor-pointer appearance-none rounded-full focus-ring"
          {...rest}
        />
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-full bg-surface-sunken shadow-neu-pressed transition-colors peer-checked:bg-primary peer-checked:shadow-none"
        />
        <span aria-hidden className="pointer-events-none relative h-2 w-2 scale-0 rounded-full bg-white transition-transform peer-checked:scale-100" />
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
