'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useApiResource } from '@/hooks/useApiResource';
import { Card, StatusBadge, Badge, LoadingState, ErrorState, EmptyState } from '@/components/ui';
import { complaintsService } from '@/services/complaints.service';
import { formatRelative } from '@/lib/format';
import { cn } from '@/lib/cn';

type Chip = 'ALL' | 'ASSIGNED' | 'IN_PROGRESS' | 'COMPLETED';

const CHIPS: { key: Chip; label: string }[] = [
  { key: 'ALL', label: 'All' },
  { key: 'ASSIGNED', label: 'Assigned' },
  { key: 'IN_PROGRESS', label: 'In progress' },
  { key: 'COMPLETED', label: 'Completed' },
];

function matches(chip: Chip, status: string): boolean {
  const s = status.toUpperCase();
  if (chip === 'ALL') return true;
  if (chip === 'ASSIGNED') return s === 'ASSIGNED' || s === 'NEW' || s === 'OPEN';
  if (chip === 'IN_PROGRESS') return s === 'IN_PROGRESS' || s === 'ON_HOLD' || s === 'REOPENED';
  if (chip === 'COMPLETED') return s === 'COMPLETED' || s === 'VERIFIED' || s === 'CLOSED';
  return true;
}

export function MyJobsView() {
  const router = useRouter();
  const [chip, setChip] = useState<Chip>('ALL');
  const jobs = useApiResource(
    () => complaintsService.list({ sortBy: 'createdAt', sortDir: 'desc', pageSize: 50 }),
    [],
  );
  const rows = useMemo(() => (jobs.data?.rows ?? []).filter((r) => matches(chip, r.status)), [jobs.data, chip]);

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">My jobs</h1>
        <p className="mt-1 text-base text-ink-muted">Jobs assigned to you, newest first.</p>
      </div>

      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {CHIPS.map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={() => setChip(c.key)}
            aria-pressed={chip === c.key}
            className={cn(
              'focus-ring shrink-0 rounded-full px-4 py-2 text-sm font-medium transition-all',
              chip === c.key
                ? 'bg-primary text-white shadow-neu-sm'
                : 'bg-surface text-ink-muted shadow-neu-sm hover:text-ink',
            )}
          >
            {c.label}
          </button>
        ))}
      </div>

      {jobs.loading && !jobs.data ? (
        <LoadingState label="Loading your jobs…" />
      ) : jobs.error ? (
        <ErrorState onRetry={jobs.reload} />
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState title="No jobs here" description="Jobs assigned to you will appear here." />
        </Card>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((j) => (
            <li key={j.id}>
              <button
                type="button"
                onClick={() => router.push(`/jobs/${j.id}`)}
                className="focus-ring block w-full rounded-lg bg-surface p-4 text-left shadow-neu transition-shadow hover:shadow-neu-lg active:shadow-neu-pressed"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">{j.complaintNo}</p>
                    <p className="truncate text-sm text-ink-muted">{j.customer?.fullName ?? '—'}</p>
                  </div>
                  <StatusBadge value={j.priority} kind="priority" size="sm" />
                </div>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <StatusBadge value={j.status} size="sm" />
                  {j.slaBreached ? (
                    <Badge tone="danger" dot>
                      SLA breached
                    </Badge>
                  ) : j.slaResolutionDueAt ? (
                    <span className="text-xs text-ink-subtle">Due {formatRelative(j.slaResolutionDueAt)}</span>
                  ) : null}
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
