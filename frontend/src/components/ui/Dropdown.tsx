'use client';

import { useEffect, useRef, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface DropdownItem {
  label: string;
  icon?: LucideIcon;
  onSelect?: () => void;
  href?: string;
  destructive?: boolean;
  disabled?: boolean;
}

export interface DropdownProps {
  trigger: React.ReactNode;
  items: DropdownItem[];
  align?: 'start' | 'end';
  /** Accessible label for the trigger button. */
  label: string;
  className?: string;
  menuClassName?: string;
  triggerClassName?: string;
}

/** Accessible menu: toggles on click, closes on outside click / Escape. */
export function Dropdown({ trigger, items, align = 'end', label, className, menuClassName, triggerClassName }: DropdownProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const firstItemRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    const raf = requestAnimationFrame(() => firstItemRef.current?.focus());
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
      cancelAnimationFrame(raf);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen((v) => !v)}
        className={cn('focus-ring rounded-md', triggerClassName)}
      >
        {trigger}
      </button>
      {open && (
        <div
          role="menu"
          aria-label={label}
          className={cn(
            'absolute z-40 mt-2 min-w-[12rem] overflow-hidden rounded-md border border-border bg-surface-raised py-1 shadow-overlay animate-scale-in',
            align === 'end' ? 'right-0' : 'left-0',
            menuClassName,
          )}
        >
          {items.map((item, idx) => {
            const Icon = item.icon;
            const content = (
              <>
                {Icon && <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden />}
                <span className="truncate">{item.label}</span>
              </>
            );
            const classes = cn(
              'flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-base transition-colors',
              item.destructive ? 'text-danger-ink hover:bg-danger-soft' : 'text-ink hover:bg-surface-sunken',
              item.disabled && 'pointer-events-none opacity-50',
            );
            if (item.href && !item.disabled) {
              return (
                <a key={idx} role="menuitem" href={item.href} className={classes} onClick={() => setOpen(false)}>
                  {content}
                </a>
              );
            }
            return (
              <button
                key={idx}
                ref={idx === 0 ? firstItemRef : undefined}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                className={classes}
                onClick={() => {
                  setOpen(false);
                  item.onSelect?.();
                }}
              >
                {content}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
