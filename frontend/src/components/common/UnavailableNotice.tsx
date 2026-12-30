import { Info } from 'lucide-react';
import { Card } from '@/components/ui';
import { cn } from '@/lib/cn';

/**
 * Honest "this capability is not exposed by the API" panel. Used instead of a
 * fake screen or a misleading "Soon" badge when a requested feature has no
 * backend endpoint (e.g. a global branch/user directory, audit-log feed,
 * integration/outbox status, or server-side configuration reads). Never implies
 * the action succeeded or that data exists.
 */
export function UnavailableNotice({
  title,
  description,
  detail,
  className,
}: {
  title: string;
  description: string;
  /** Optional secondary line, e.g. the exact missing endpoint contract. */
  detail?: React.ReactNode;
  className?: string;
}) {
  return (
    <Card elevation="flat" className={cn('flex items-start gap-3', className)}>
      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-info-soft text-info-ink">
        <Info className="h-5 w-5" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-md font-semibold text-ink">{title}</p>
        <p className="mt-1 text-sm text-ink-muted">{description}</p>
        {detail && <p className="mt-2 text-xs text-ink-subtle">{detail}</p>}
      </div>
    </Card>
  );
}
