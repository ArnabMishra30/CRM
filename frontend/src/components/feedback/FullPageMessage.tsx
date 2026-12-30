import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Brand } from '@/components/layout/Brand';

const linkBtnBase =
  'focus-ring inline-flex h-11 w-full items-center justify-center rounded-md px-4 text-base font-medium transition-all sm:w-auto';
const linkBtnPrimary = cn(linkBtnBase, 'bg-primary text-white shadow-neu-sm hover:bg-primary-hover');
const linkBtnSecondary = cn(linkBtnBase, 'bg-surface text-ink shadow-neu-sm hover:text-primary');

export interface FullPageMessageProps {
  code?: string;
  icon: LucideIcon;
  tone?: 'primary' | 'danger' | 'warning';
  title: string;
  description: string;
  primaryAction?: { label: string; href: string };
  secondaryAction?: { label: string; href: string };
}

const TONE: Record<NonNullable<FullPageMessageProps['tone']>, string> = {
  primary: 'bg-primary-soft text-primary-ink',
  danger: 'bg-danger-soft text-danger-ink',
  warning: 'bg-warning-soft text-warning-ink',
};

/** Centered full-viewport message for 403 / 404 / fatal states. */
export function FullPageMessage({
  code,
  icon: Icon,
  tone = 'primary',
  title,
  description,
  primaryAction,
  secondaryAction,
}: FullPageMessageProps) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 bg-bg px-6 py-12">
      <Brand />
      <div className="w-full max-w-md rounded-xl bg-surface p-8 text-center shadow-neu">
        <span className={`mx-auto mb-5 inline-flex h-16 w-16 items-center justify-center rounded-full ${TONE[tone]}`}>
          <Icon className="h-7 w-7" aria-hidden />
        </span>
        {code && <p className="text-sm font-semibold uppercase tracking-widest text-ink-subtle">{code}</p>}
        <h1 className="mt-1 text-2xl font-semibold text-ink">{title}</h1>
        <p className="mt-2 text-base text-ink-muted">{description}</p>
        {(primaryAction || secondaryAction) && (
          <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
            {primaryAction && (
              <Link href={primaryAction.href} className={linkBtnPrimary}>
                {primaryAction.label}
              </Link>
            )}
            {secondaryAction && (
              <Link href={secondaryAction.href} className={linkBtnSecondary}>
                {secondaryAction.label}
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
