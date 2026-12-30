'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus } from 'lucide-react';
import { useListController } from '@/hooks/useListController';
import { ResourceList } from '@/components/data/ResourceList';
import { PageHeader } from '@/components/layout/PageHeader';
import { RequirePermission } from '@/components/auth/RequirePermission';
import { Button, Select, StatusBadge, type Column } from '@/components/ui';
import { purchaseOrdersService, type PurchaseOrder } from '@/services/purchaseOrders.service';
import { formatDateTime, humanizeEnum } from '@/lib/format';
import { PoCreateModal } from './PoCreateModal';

const STATUS_OPTIONS = [
  { value: 'DRAFT', label: 'Draft' },
  { value: 'SUBMITTED', label: 'Submitted' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'RECEIVED', label: 'Received' },
  { value: 'CANCELLED', label: 'Cancelled' },
];
const TYPE_OPTIONS = [
  { value: 'MSL', label: 'MSL' },
  { value: 'REORDER', label: 'Reorder' },
  { value: 'MANUAL', label: 'Manual' },
];

export function PurchaseOrdersView() {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const c = useListController<PurchaseOrder>((q) => purchaseOrdersService.list(q), {
    sortBy: 'poDate',
    sortDir: 'desc',
    searchable: false,
  });

  const columns: Column<PurchaseOrder>[] = [
    {
      key: 'poNo',
      header: 'PO number',
      primary: true,
      render: (r) => (
        <div className="flex flex-col">
          <span className="font-semibold text-ink">{r.poNo}</span>
          <span className="text-xs text-ink-subtle">{humanizeEnum(r.type)}</span>
        </div>
      ),
    },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge value={r.status} /> },
    { key: 'location', header: 'Location', hideOnMobile: true, render: (r) => r.location?.name ?? '—' },
    {
      key: 'lines',
      header: 'Lines / qty',
      align: 'right',
      hideOnMobile: true,
      render: (r) => {
        const lines = r.lines ?? [];
        const totalQty = lines.reduce((s, l) => s + (l.quantity ?? 0), 0);
        return `${lines.length} · ${totalQty}`;
      },
    },
    { key: 'poDate', header: 'PO date', align: 'right', render: (r) => formatDateTime(r.poDate) },
  ];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Purchase orders"
        description="Spare-part replenishment orders and the goods receipts that bring stock in."
        actions={
          <RequirePermission anyOf={['inventory:write']}>
            <Button leftIcon={Plus} onClick={() => setCreating(true)}>
              New purchase order
            </Button>
          </RequirePermission>
        }
      />

      <ResourceList
        controller={c}
        columns={columns}
        rowKey={(r) => r.id}
        searchable={false}
        onRowClick={(r) => router.push(`/purchase-orders/${r.id}`)}
        emptyTitle="No purchase orders"
        emptyDescription="Raise a replenishment order to bring spare parts into stock."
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
          </>
        }
      />

      <PoCreateModal open={creating} onClose={() => setCreating(false)} onSaved={() => c.reload()} />
    </div>
  );
}
