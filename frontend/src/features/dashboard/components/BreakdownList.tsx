'use client';

import { StatusBadge, EmptyState } from '@/components/ui';
import { formatNumber } from '@/lib/format';

export interface BreakdownListProps {
  data: Record<string, number>;
  kind?: 'status' | 'priority';
  emptyLabel?: string;
}

/**
 * Renders a keyed count map (e.g. complaints byStatus) as labelled rows with a
 * proportion bar. Order is by count desc. Unknown keys degrade gracefully via
 * StatusBadge.
 */
export function BreakdownList({ data, kind = 'status', emptyLabel = 'No data in range' }: BreakdownListProps) {
  const entries = Object.entries(data ?? {}).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((sum, [, n]) => sum + n, 0);

  if (entries.length === 0 || total === 0) {
    return <EmptyState title={emptyLabel} description="Counts will appear here once there is activity." />;
  }

  return (
    <ul className="flex flex-col gap-3">
      {entries.map(([key, count]) => {
        const pct = total > 0 ? Math.round((count / total) * 100) : 0;
        return (
          <li key={key} className="flex items-center gap-3">
            <div className="w-28 shrink-0 sm:w-32">
              <StatusBadge value={key} kind={kind} size="sm" />
            </div>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-sunken" aria-hidden>
              <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
            </div>
            <span className="w-14 shrink-0 text-right text-sm font-semibold tabular-nums text-ink">
              {formatNumber(count)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
