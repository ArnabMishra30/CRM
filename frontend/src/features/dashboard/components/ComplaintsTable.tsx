'use client';

import { AlertTriangle } from 'lucide-react';
import { DataTable, StatusBadge, type Column } from '@/components/ui';
import type { ApiError } from '@/lib/api-error';
import type { ComplaintListItem } from '@/types/domain';
import { formatDate, formatRelative } from '@/lib/format';

function buildColumns(showBranch: boolean): Column<ComplaintListItem>[] {
  const columns: Column<ComplaintListItem>[] = [
    {
      key: 'complaintNo',
      header: 'Complaint',
      primary: true,
      render: (c) => <span className="font-semibold text-ink">{c.complaintNo}</span>,
    },
    {
      key: 'customer',
      header: 'Customer',
      render: (c) =>
        c.customer ? (
          <div className="flex flex-col">
            <span className="text-ink">{c.customer.fullName}</span>
            <span className="text-xs text-ink-subtle">{c.customer.customerCode}</span>
          </div>
        ) : (
          <span className="text-ink-subtle">—</span>
        ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (c) => <StatusBadge value={c.status} />,
    },
    {
      key: 'priority',
      header: 'Priority',
      render: (c) => <StatusBadge value={c.priority} kind="priority" dot={false} />,
    },
    {
      key: 'sla',
      header: 'Resolution SLA',
      render: (c) =>
        c.slaBreached ? (
          <span className="inline-flex items-center gap-1 text-sm font-medium text-danger-ink">
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden /> Breached
          </span>
        ) : c.slaResolutionDueAt ? (
          <span className="text-sm text-ink-muted">{formatRelative(c.slaResolutionDueAt)}</span>
        ) : (
          <span className="text-ink-subtle">—</span>
        ),
    },
    {
      key: 'createdAt',
      header: 'Logged',
      hideOnMobile: true,
      render: (c) => <span className="text-sm text-ink-muted">{formatDate(c.createdAt)}</span>,
    },
  ];
  if (showBranch) {
    columns.splice(2, 0, {
      key: 'branch',
      header: 'Branch',
      hideOnMobile: true,
      render: (c) => <span className="text-ink-muted">{c.branch?.name ?? '—'}</span>,
    });
  }
  return columns;
}

export interface ComplaintsTableProps {
  data: ComplaintListItem[];
  loading?: boolean;
  error?: ApiError | null;
  onRetry?: () => void;
  showBranch?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
}

export function ComplaintsTable({
  data,
  loading,
  error,
  onRetry,
  showBranch = false,
  emptyTitle = 'No complaints',
  emptyDescription = 'There are no complaints to show here yet.',
}: ComplaintsTableProps) {
  return (
    <DataTable<ComplaintListItem>
      columns={buildColumns(showBranch)}
      data={data}
      rowKey={(c) => c.id}
      loading={loading}
      error={Boolean(error)}
      onRetry={onRetry}
      emptyTitle={emptyTitle}
      emptyDescription={emptyDescription}
    />
  );
}
