'use client';

import { forwardRef } from 'react';
import type { ButtonHTMLAttributes } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Spinner } from './Spinner';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: LucideIcon;
  rightIcon?: LucideIcon;
  fullWidth?: boolean;
}

/*
 * Neumorphic button. Variants keep a visible boundary (raised shadow or ring)
 * so edges never disappear, a clear hover/active press, and token-based focus.
 */
const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-primary text-white shadow-neu-sm hover:bg-primary-hover active:shadow-neu-pressed disabled:bg-primary/50',
  secondary:
    'bg-surface text-ink shadow-neu-sm hover:text-primary active:shadow-neu-pressed disabled:text-ink-subtle',
  ghost:
    'bg-transparent text-ink-muted hover:bg-surface-sunken hover:text-ink active:bg-surface-sunken disabled:text-ink-subtle',
  danger:
    'bg-danger text-white shadow-neu-sm hover:bg-danger/90 active:shadow-neu-pressed disabled:bg-danger/50',
  success:
    'bg-success text-white shadow-neu-sm hover:bg-success/90 active:shadow-neu-pressed disabled:bg-success/50',
};

const SIZES: Record<ButtonSize, string> = {
  sm: 'h-9 px-3 text-sm gap-1.5 rounded-sm',
  md: 'h-11 px-4 text-base gap-2 rounded-md',
  lg: 'h-12 px-6 text-md gap-2 rounded-md',
};

const ICON_SIZE: Record<ButtonSize, string> = { sm: 'h-4 w-4', md: 'h-[18px] w-[18px]', lg: 'h-5 w-5' };

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading = false,
    leftIcon: LeftIcon,
    rightIcon: RightIcon,
    fullWidth,
    disabled,
    className,
    children,
    type = 'button',
    ...rest
  },
  ref,
) {
  const isDisabled = disabled || loading;
  return (
    <button
      ref={ref}
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={cn(
        'focus-ring inline-flex select-none items-center justify-center font-medium transition-all duration-150',
        'disabled:cursor-not-allowed disabled:shadow-none',
        VARIANTS[variant],
        SIZES[size],
        fullWidth && 'w-full',
        className,
      )}
      {...rest}
    >
      {loading ? (
        <Spinner size="sm" className={ICON_SIZE[size]} />
      ) : (
        LeftIcon && <LeftIcon className={ICON_SIZE[size]} aria-hidden />
      )}
      {children && <span className={cn(loading && 'opacity-90')}>{children}</span>}
      {!loading && RightIcon && <RightIcon className={ICON_SIZE[size]} aria-hidden />}
    </button>
  );
});
