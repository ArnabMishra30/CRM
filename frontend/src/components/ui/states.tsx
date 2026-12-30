'use client';

import type { LucideIcon } from 'lucide-react';
import { Inbox, AlertTriangle, RefreshCw, Lock } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Spinner } from './Spinner';
import { Button } from './Button';

/** Centered loading state for a region or full page. */
export function LoadingState({ label = 'Loading…', className }: { label?: string; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-3 py-12 text-ink-muted', className)}>
      <Spinner size="lg" className="text-primary" label={label} />
      <p className="text-sm">{label}</p>
    </div>
  );
}

interface MessageStateProps {
  title: string;
  description?: string;
  icon?: LucideIcon;
  action?: React.ReactNode;
  className?: string;
}

function MessageState({ title, description, icon: Icon = Inbox, action, className }: MessageStateProps) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-3 px-6 py-12 text-center', className)}>
      <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-surface shadow-neu">
        <Icon className="h-6 w-6 text-ink-subtle" aria-hidden />
      </span>
      <div className="max-w-sm">
        <p className="text-md font-semibold text-ink">{title}</p>
        {description && <p className="mt-1 text-sm text-ink-muted">{description}</p>}
      </div>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}

/** Empty result set. */
export function EmptyState(props: Omit<MessageStateProps, 'icon'> & { icon?: LucideIcon }) {
  return <MessageState icon={Inbox} {...props} />;
}

/** Error loading data, with an optional retry. */
export function ErrorState({
  title = 'Something went wrong',
  description = 'We could not load this content. Please try again.',
  onRetry,
  className,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <MessageState
      icon={AlertTriangle}
      title={title}
      description={description}
      className={className}
      action={
        onRetry ? (
          <Button variant="secondary" size="sm" leftIcon={RefreshCw} onClick={onRetry}>
            Try again
          </Button>
        ) : undefined
      }
    />
  );
}

/** A "not permitted" inline state (distinct from the full 403 page). */
export function ForbiddenState({
  title = 'You don’t have access',
  description = 'Your account doesn’t have permission to view this. Contact an administrator if you need access.',
  className,
}: {
  title?: string;
  description?: string;
  className?: string;
}) {
  return <MessageState icon={Lock} title={title} description={description} className={className} />;
}
