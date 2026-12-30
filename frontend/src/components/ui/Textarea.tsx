'use client';

import { forwardRef, useId } from 'react';
import type { TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';
import { FieldShell } from './FieldShell';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
  error?: string;
  containerClassName?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, hint, error, id, required, className, containerClassName, disabled, rows = 4, ...rest },
  ref,
) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const hintId = `${fieldId}-hint`;
  const errorId = `${fieldId}-error`;
  return (
    <FieldShell
      label={label}
      hint={hint}
      error={error}
      required={required}
      htmlFor={fieldId}
      hintId={hintId}
      errorId={errorId}
      className={containerClassName}
    >
      <textarea
        ref={ref}
        id={fieldId}
        rows={rows}
        required={required}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : hint ? hintId : undefined}
        className={cn(
          'neu-inset w-full resize-y rounded-md border border-transparent px-3.5 py-2.5 text-base text-ink',
          'placeholder:text-ink-subtle transition-shadow duration-150',
          'focus:outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/55',
          error && 'border-danger/60 ring-1 ring-danger/40',
          disabled && 'cursor-not-allowed opacity-60',
          className,
        )}
        {...rest}
      />
    </FieldShell>
  );
});
