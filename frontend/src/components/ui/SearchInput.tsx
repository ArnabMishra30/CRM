'use client';

import { forwardRef } from 'react';
import { Search, X } from 'lucide-react';
import type { InputProps } from './Input';
import { Input } from './Input';

export interface SearchInputProps extends Omit<InputProps, 'leftIcon' | 'type' | 'rightSlot'> {
  onClear?: () => void;
}

/** Search field with a leading magnifier and an optional clear affordance. */
export const SearchInput = forwardRef<HTMLInputElement, SearchInputProps>(function SearchInput(
  { onClear, value, placeholder = 'Search…', ...rest },
  ref,
) {
  const showClear = Boolean(onClear && value);
  return (
    <Input
      ref={ref}
      type="search"
      leftIcon={Search}
      value={value}
      placeholder={placeholder}
      rightSlot={
        showClear ? (
          <button
            type="button"
            onClick={onClear}
            aria-label="Clear search"
            className="focus-ring flex h-8 w-8 items-center justify-center rounded-sm text-ink-subtle hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        ) : undefined
      }
      {...rest}
    />
  );
});
