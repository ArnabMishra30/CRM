'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Truck, AlertTriangle } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { ResourceList } from '@/components/data/ResourceList';
import { RequirePermission } from '@/components/auth/RequirePermission';
import { useListController } from '@/hooks/useListController';
import { useApiResource } from '@/hooks/useApiResource';
import { Button, Select, Badge, StatusBadge, Card, type Column, type BadgeTone } from '@/components/ui';
import { challansService, type Challan } from '@/services/challans.service';
import { formatDateTime, humanizeEnum } from '@/lib/format';
import { ChallanCreateModal } from './ChallanCreateModal';

const STATUS_OPTIONS = [
  { value: 'DRAFT', label: 'Draft' },
  { value: 'DISPATCHED', label: 'Dispatched' },
  { value: 'RECEIVED', label: 'Received' },
  { value: 'SETTLED', label: 'Settled' },
];
const TYPE_OPTIONS = [
  { value: 'ISSUE', label: 'Issue' },
  { value: 'TRANSFER', label: 'Transfer' },
  { value: 'DEFECTIVE_OUT', label: 'Defective out' },
  { value: 'RETURN', label: 'Return' },
];
const MODE_OPTIONS = [
  { value: 'RGP', label: 'RGP (returnable)' },
  { value: 'NRGP', label: 'NRGP (non-returnable)' },
  { value: 'NONE', label: 'None' },
];

const modeTone = (mode: string): BadgeTone => (mode === 'RGP' ? 'info' : mode === 'NRGP' ? 'warning' : 'neutral');

export function ChallansView() {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const c = useListController<Challan>((q) => challansService.list(q), { sortBy: 'createdAt', sortDir: 'desc', searchable: false });
  const outstanding = useApiResource(() => challansService.outstandingRgp(), []);

  const outstandingRows = outstanding.data ?? [];
  const overdueCount = outstandingRows.filter((r) => r.overdue).length;

  const columns: Column<Challan>[] = [
    {
      key: 'challanNo',
      header: 'Gate pass',
      primary: true,
      render: (r) => (
        <div className="flex flex-col">
          <span className="font-semibold text-ink">{r.challanNo}</span>
          <span className="text-xs text-ink-subtle">{humanizeEnum(r.type)}</span>
        </div>
      ),
    },
    { key: 'mode', header: 'Mode', render: (r) => <Badge tone={modeTone(r.mode)}>{r.mode}</Badge> },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge value={r.status} /> },
    {
      key: 'route',
      header: 'From → To',
      hideOnMobile: true,
      render: (r) => (
        <span className="text-sm text-ink-muted">
          {r.fromLocation?.name ?? '—'} <span className="text-ink-subtle">→</span> {r.toLocation?.name ?? '—'}
        </span>
      ),
    },
    { key: 'lines', header: 'Lines', align: 'right', hideOnMobile: true, render: (r) => r.lines?.length ?? 0 },
    { key: 'dispatchedAt', header: 'Dispatched', hideOnMobile: true, render: (r) => formatDateTime(r.dispatchedAt) },
  ];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Gate passes"
        description="Returnable (RGP) and non-returnable (NRGP) stock gate passes."
        actions={
          <RequirePermission anyOf={['inventory:write']}>
            <Button leftIcon={Plus} onClick={() => setCreating(true)}>
              New gate pass
            </Button>
          </RequirePermission>
        }
      />

      {outstandingRows.length > 0 && (
        <Card className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <div className="flex items-center gap-2 text-sm text-ink">
            <Truck className="h-4 w-4 text-primary" aria-hidden />
            <span className="font-semibold">{outstandingRows.length}</span> outstanding RGP{outstandingRows.length === 1 ? '' : 's'}
          </div>
          {overdueCount > 0 && (
            <div className="flex items-center gap-2 text-sm text-danger-ink">
              <AlertTriangle className="h-4 w-4" aria-hidden />
              <span className="font-semibold">{overdueCount}</span> overdue for return
            </div>
          )}
        </Card>
      )}

      <ResourceList
        controller={c}
        columns={columns}
        rowKey={(r) => r.id}
        searchable={false}
        onRowClick={(r) => router.push(`/challans/${r.id}`)}
        emptyTitle="No gate passes yet"
        emptyDescription="Create a gate pass to issue, transfer or return stock."
        filters={
          <>
            <Select
              aria-label="Filter by status"
              options={STATUS_OPTIONS}
              placeholder="All statuses"
              value={c.filters.status ?? ''}
              onChange={(e) => c.setFilter('status', e.target.value)}
              containerClassName="w-full sm:w-44"
            />
            <Select
              aria-label="Filter by type"
              options={TYPE_OPTIONS}
              placeholder="All types"
              value={c.filters.type ?? ''}
              onChange={(e) => c.setFilter('type', e.target.value)}
              containerClassName="w-full sm:w-40"
            />
            <Select
              aria-label="Filter by mode"
              options={MODE_OPTIONS}
              placeholder="All modes"
              value={c.filters.mode ?? ''}
              onChange={(e) => c.setFilter('mode', e.target.value)}
              containerClassName="w-full sm:w-44"
            />
          </>
        }
      />

      <ChallanCreateModal
        open={creating}
        onClose={() => setCreating(false)}
        onSaved={() => {
          c.reload();
          outstanding.reload();
        }}
      />
    </div>
  );
}
