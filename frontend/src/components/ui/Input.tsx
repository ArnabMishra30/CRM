'use client';

import { forwardRef, useId } from 'react';
import type { InputHTMLAttributes } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';
import { FieldShell } from './FieldShell';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  leftIcon?: LucideIcon;
  /** Element rendered at the right edge (e.g. a toggle button). */
  rightSlot?: React.ReactNode;
  containerClassName?: string;
}

/** Inset (sunken) neumorphic text input with distinct focus/error/disabled states. */
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, hint, error, leftIcon: LeftIcon, rightSlot, id, required, className, containerClassName, disabled, ...rest },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  return (
    <FieldShell
      label={label}
      hint={hint}
      error={error}
      required={required}
      htmlFor={inputId}
      hintId={hintId}
      errorId={errorId}
      className={containerClassName}
    >
      <div className="relative flex items-center">
        {LeftIcon && (
          <LeftIcon className="pointer-events-none absolute left-3 h-[18px] w-[18px] text-ink-subtle" aria-hidden />
        )}
        <input
          ref={ref}
          id={inputId}
          required={required}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : hint ? hintId : undefined}
          className={cn(
            'neu-inset h-11 w-full rounded-md border border-transparent px-3.5 text-base text-ink',
            'placeholder:text-ink-subtle transition-shadow duration-150',
            'focus:outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/55',
            LeftIcon && 'pl-10',
            rightSlot && 'pr-11',
            error && 'border-danger/60 ring-1 ring-danger/40',
            disabled && 'cursor-not-allowed opacity-60',
            className,
          )}
          {...rest}
        />
        {rightSlot && <div className="absolute right-1.5 flex items-center">{rightSlot}</div>}
      </div>
    </FieldShell>
  );
});
