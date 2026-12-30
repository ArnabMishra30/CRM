'use client';

import { forwardRef } from 'react';
import type { ButtonHTMLAttributes } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: LucideIcon;
  /** Required: icon-only buttons must have an accessible name. */
  label: string;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'solid' | 'ghost';
}

const SIZES = { sm: 'h-9 w-9', md: 'h-10 w-10', lg: 'h-11 w-11' } as const;
const ICON = { sm: 'h-4 w-4', md: 'h-[18px] w-[18px]', lg: 'h-5 w-5' } as const;

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { icon: Icon, label, size = 'md', variant = 'ghost', className, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        'focus-ring inline-flex items-center justify-center rounded-md text-ink-muted transition-all duration-150',
        'hover:text-ink active:scale-95 disabled:cursor-not-allowed disabled:text-ink-subtle',
        variant === 'solid' ? 'bg-surface shadow-neu-sm active:shadow-neu-pressed' : 'hover:bg-surface-sunken',
        SIZES[size],
        className,
      )}
      {...rest}
    >
      <Icon className={ICON[size]} aria-hidden />
    </button>
  );
});
