import { cn } from '@/lib/cn';
import { EmptyState } from '@/components/ui';

export type TimelineTone = 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export interface TimelineEntry {
  title: React.ReactNode;
  time?: React.ReactNode;
  description?: React.ReactNode;
  tone?: TimelineTone;
}

const DOT: Record<TimelineTone, string> = {
  primary: 'bg-primary',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  info: 'bg-info',
  neutral: 'bg-ink-subtle',
};

/** Vertical activity/status timeline. */
export function Timeline({ entries, emptyLabel = 'No activity yet' }: { entries: TimelineEntry[]; emptyLabel?: string }) {
  if (entries.length === 0) {
    return <EmptyState title={emptyLabel} description="Events will appear here as they happen." />;
  }
  return (
    <ol className="relative flex flex-col">
      {entries.map((e, i) => {
        const last = i === entries.length - 1;
        return (
          <li key={i} className="relative flex gap-3 pb-5 last:pb-0">
            {!last && <span aria-hidden className="absolute left-[7px] top-4 h-full w-px bg-border" />}
            <span aria-hidden className={cn('mt-1 h-3.5 w-3.5 shrink-0 rounded-full ring-4 ring-surface', DOT[e.tone ?? 'neutral'])} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <p className="text-base font-medium text-ink">{e.title}</p>
                {e.time && <span className="text-xs text-ink-subtle">{e.time}</span>}
              </div>
              {e.description && <p className="mt-0.5 text-sm text-ink-muted">{e.description}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
