'use client';

import { forwardRef, useId } from 'react';
import type { SelectHTMLAttributes } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/cn';
import { FieldShell } from './FieldShell';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'children'> {
  label?: string;
  hint?: string;
  error?: string;
  options: SelectOption[];
  placeholder?: string;
  containerClassName?: string;
}

/** Native-backed select (accessible, keyboard-friendly) with neumorphic styling. */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, hint, error, options, placeholder, id, required, className, containerClassName, disabled, ...rest },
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
      <div className="relative flex items-center">
        <select
          ref={ref}
          id={fieldId}
          required={required}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : hint ? hintId : undefined}
          className={cn(
            'neu-inset h-11 w-full appearance-none rounded-md border border-transparent pl-3.5 pr-10 text-base text-ink',
            'transition-shadow duration-150 focus:outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/55',
            error && 'border-danger/60 ring-1 ring-danger/40',
            disabled && 'cursor-not-allowed opacity-60',
            className,
          )}
          {...rest}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((opt) => (
            <option key={opt.value} value={opt.value} disabled={opt.disabled}>
              {opt.label}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 h-[18px] w-[18px] text-ink-subtle" aria-hidden />
      </div>
    </FieldShell>
  );
});
