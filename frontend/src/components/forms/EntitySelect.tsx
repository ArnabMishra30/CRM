'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, Check, Search, Loader2 } from 'lucide-react';
import { cn } from '@/lib/cn';
import { FieldShell } from '@/components/ui/FieldShell';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';

export interface EntityOption {
  value: string;
  label: string;
  hint?: string;
}

export interface EntitySelectProps {
  label?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  value: string | null;
  /** Current selection's display option, so the label shows without a refetch. */
  selected?: EntityOption | null;
  onChange: (value: string | null, option: EntityOption | null) => void;
  /** Async search for options. Called with the (debounced) query text. */
  fetchOptions: (query: string) => Promise<EntityOption[]>;
}

/**
 * Accessible async combobox for selecting a backend entity by searching it.
 * Used by create/edit forms (customer, product, technician, part, plan, …).
 */
export function EntitySelect({
  label,
  hint,
  error,
  required,
  disabled,
  placeholder = 'Search and select…',
  value,
  selected: selectedProp = null,
  onChange,
  fetchOptions,
}: EntitySelectProps) {
  const fieldId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [options, setOptions] = useState<EntityOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<EntityOption | null>(selectedProp);
  const debounced = useDebouncedValue(query, 300);

  useEffect(() => setSelected(selectedProp), [selectedProp]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    fetchOptions(debounced.trim())
      .then((opts) => active && setOptions(opts))
      .catch(() => active && setOptions([]))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced, open]);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const pick = (opt: EntityOption) => {
    setSelected(opt);
    onChange(opt.value, opt);
    setOpen(false);
  };

  return (
    <FieldShell label={label} hint={hint} error={error} required={required} htmlFor={fieldId}>
      <div ref={rootRef} className="relative">
        <button
          type="button"
          id={fieldId}
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className={cn(
            'neu-inset flex h-11 w-full items-center justify-between gap-2 rounded-md border border-transparent px-3.5 text-left text-base',
            'focus-ring transition-shadow',
            error && 'border-danger/60 ring-1 ring-danger/40',
            disabled && 'cursor-not-allowed opacity-60',
          )}
        >
          <span className={cn('truncate', selected ? 'text-ink' : 'text-ink-subtle')}>
            {selected ? selected.label : placeholder}
          </span>
          <ChevronDown className="h-[18px] w-[18px] shrink-0 text-ink-subtle" aria-hidden />
        </button>

        {open && (
          <div className="absolute z-40 mt-2 w-full overflow-hidden rounded-md border border-border bg-surface-raised shadow-overlay animate-scale-in">
            <div className="flex items-center gap-2 border-b border-border px-3 py-2">
              <Search className="h-4 w-4 shrink-0 text-ink-subtle" aria-hidden />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Type to search…"
                className="w-full bg-transparent text-base text-ink outline-none placeholder:text-ink-subtle"
              />
              {loading && <Loader2 className="h-4 w-4 animate-spin text-ink-subtle" aria-hidden />}
            </div>
            <ul role="listbox" className="max-h-60 overflow-y-auto py-1">
              {options.length === 0 && !loading && (
                <li className="px-3.5 py-2 text-sm text-ink-subtle">No matches</li>
              )}
              {options.map((opt) => (
                <li key={opt.value}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={opt.value === value}
                    onClick={() => pick(opt)}
                    className="flex w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-base text-ink hover:bg-surface-sunken"
                  >
                    <span className="min-w-0">
                      <span className="block truncate">{opt.label}</span>
                      {opt.hint && <span className="block truncate text-xs text-ink-subtle">{opt.hint}</span>}
                    </span>
                    {opt.value === value && <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden />}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </FieldShell>
  );
}
