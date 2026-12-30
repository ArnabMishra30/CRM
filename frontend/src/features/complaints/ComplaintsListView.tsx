'use client';

import { useRouter } from 'next/navigation';
import { Plus, AlertTriangle } from 'lucide-react';
import { useListController } from '@/hooks/useListController';
import { ResourceList } from '@/components/data/ResourceList';
import { PageHeader } from '@/components/layout/PageHeader';
import { RequirePermission } from '@/components/auth/RequirePermission';
import { Button, Select, StatusBadge, Badge, type Column } from '@/components/ui';
import { complaintsService } from '@/services/complaints.service';
import type { ComplaintListItem } from '@/types/domain';
import { formatRelative, formatDateTime } from '@/lib/format';
import { COMPLAINT_STATUS_OPTIONS, PRIORITY_OPTIONS } from './constants';

export function ComplaintsListView() {
  const router = useRouter();
  const c = useListController<ComplaintListItem>((q) => complaintsService.list(q), {
    sortBy: 'createdAt',
    sortDir: 'desc',
  });

  const columns: Column<ComplaintListItem>[] = [
    {
      key: 'complaintNo',
      header: 'Complaint',
      primary: true,
      sortable: true,
      render: (r) => (
        <div className="flex flex-col">
          <span className="font-semibold text-ink">{r.complaintNo}</span>
          <span className="text-xs text-ink-subtle">{r.branch?.name ?? '—'}</span>
        </div>
      ),
    },
    {
      key: 'customer',
      header: 'Customer',
      render: (r) =>
        r.customer ? (
          <div className="flex flex-col">
            <span className="text-ink">{r.customer.fullName}</span>
            <span className="text-xs text-ink-subtle">{r.customer.customerCode}</span>
          </div>
        ) : (
          '—'
        ),
    },
    {
      key: 'priority',
      header: 'Priority',
      sortable: true,
      render: (r) => <StatusBadge value={r.priority} kind="priority" />,
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: (r) => <StatusBadge value={r.status} />,
    },
    {
      key: 'slaResolutionDueAt',
      header: 'SLA',
      sortable: true,
      render: (r) =>
        r.slaBreached ? (
          <Badge tone="danger" dot>
            Breached
          </Badge>
        ) : r.slaResolutionDueAt ? (
          <span className="text-sm text-ink-muted">{formatRelative(r.slaResolutionDueAt)}</span>
        ) : (
          '—'
        ),
    },
    {
      key: 'createdAt',
      header: 'Logged',
      sortable: true,
      hideOnMobile: true,
      render: (r) => <span className="text-sm text-ink-muted">{formatDateTime(r.createdAt)}</span>,
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Complaints"
        description="Service requests across your scope, with live SLA status."
        actions={
          <RequirePermission anyOf={['complaint:write']}>
            <Button leftIcon={Plus} onClick={() => router.push('/complaints/new')}>
              New complaint
            </Button>
          </RequirePermission>
        }
      />

      <ResourceList
        controller={c}
        columns={columns}
        rowKey={(r) => r.id}
        onRowClick={(r) => router.push(`/complaints/${r.id}`)}
        searchPlaceholder="Search by number, customer…"
        emptyTitle="No complaints found"
        emptyDescription="Try adjusting the filters, or create a new complaint."
        filters={
          <>
            <Select
              aria-label="Filter by status"
              options={COMPLAINT_STATUS_OPTIONS}
              placeholder="All statuses"
              value={c.filters.status ?? ''}
              onChange={(e) => c.setFilter('status', e.target.value)}
              containerClassName="w-full sm:w-44"
            />
            <Select
              aria-label="Filter by priority"
              options={PRIORITY_OPTIONS}
              placeholder="All priorities"
              value={c.filters.priority ?? ''}
              onChange={(e) => c.setFilter('priority', e.target.value)}
              containerClassName="w-full sm:w-40"
            />
            <Select
              aria-label="Filter by SLA"
              options={[{ value: 'true', label: 'SLA breached' }]}
              placeholder="Any SLA"
              value={c.filters.breached ?? ''}
              onChange={(e) => c.setFilter('breached', e.target.value)}
              containerClassName="w-full sm:w-40"
            />
          </>
        }
      />
      <p className="flex items-center gap-1.5 text-xs text-ink-subtle">
        <AlertTriangle className="h-3.5 w-3.5" aria-hidden />
        SLA status is computed by the backend; a breach is flagged when the resolution due time passes.
      </p>
    </div>
  );
}
