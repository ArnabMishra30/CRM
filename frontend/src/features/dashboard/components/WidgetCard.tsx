'use client';

import { Card, CardHeader, CardTitle, CardDescription, ErrorState, ForbiddenState, LoadingState } from '@/components/ui';
import type { ApiError } from '@/lib/api-error';
import { cn } from '@/lib/cn';

export interface WidgetCardProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
  loading?: boolean;
  error?: ApiError | null;
  onRetry?: () => void;
  /** Show a compact loading state instead of the full-height one. */
  minHeight?: boolean;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}

/**
 * Standard dashboard widget frame. Renders a consistent header and resolves the
 * four data states uniformly: loading → error/forbidden → content. A forbidden
 * error renders an honest "no access" state rather than a broken widget.
 */
export function WidgetCard({
  title,
  description,
  action,
  loading,
  error,
  onRetry,
  minHeight = true,
  className,
  bodyClassName,
  children,
}: WidgetCardProps) {
  return (
    <Card className={cn('flex flex-col', className)}>
      <CardHeader>
        <div className="min-w-0">
          <CardTitle>{title}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </div>
        {action}
      </CardHeader>
      <div className={cn('flex-1', minHeight && 'min-h-[8rem]', bodyClassName)}>
        {loading ? (
          <LoadingState className="py-8" />
        ) : error ? (
          error.isForbidden ? (
            <ForbiddenState
              title="No access to this data"
              description="Your account doesn’t have permission to view this metric."
            />
          ) : (
            <ErrorState onRetry={onRetry} description={error.message} />
          )
        ) : (
          children
        )}
      </div>
    </Card>
  );
}
