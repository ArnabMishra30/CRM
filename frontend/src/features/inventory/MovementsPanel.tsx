'use client';

import { useListController } from '@/hooks/useListController';
import { ResourceList } from '@/components/data/ResourceList';
import { Select, StatusBadge, type Column } from '@/components/ui';
import { inventoryService, type StockMovement } from '@/services/inventory.service';
import { formatDateTime } from '@/lib/format';

const TYPE_OPTIONS = [
  { value: 'INWARD', label: 'Inward' },
  { value: 'TRANSFER', label: 'Transfer' },
  { value: 'ADJUSTMENT', label: 'Adjustment' },
  { value: 'ISSUE', label: 'Issue' },
  { value: 'CONSUMPTION', label: 'Consumption' },
];

export function MovementsPanel() {
  const c = useListController<StockMovement>((q) => inventoryService.movements(q), {
    sortBy: 'createdAt',
    sortDir: 'desc',
    searchable: false,
  });

  const columns: Column<StockMovement>[] = [
    {
      key: 'movementNo',
      header: 'Movement',
      primary: true,
      render: (r) => (
        <div className="flex flex-col">
          <span className="font-semibold text-ink">{r.movementNo}</span>
          <span className="text-xs text-ink-subtle">{formatDateTime(r.createdAt)}</span>
        </div>
      ),
    },
    { key: 'type', header: 'Type', render: (r) => <StatusBadge value={r.type} /> },
    {
      key: 'sparePart',
      header: 'Part',
      render: (r) => r.sparePart?.name ?? r.sparePartId.slice(0, 8),
    },
    { key: 'quantity', header: 'Qty', align: 'right', render: (r) => <span className="font-semibold tabular-nums">{r.quantity}</span> },
    { key: 'note', header: 'Note', hideOnMobile: true, render: (r) => r.note ?? '—' },
  ];

  return (
    <ResourceList
      controller={c}
      columns={columns}
      rowKey={(r) => r.id}
      searchable={false}
      emptyTitle="No stock movements"
      filters={
        <Select
          aria-label="Filter by type"
          options={TYPE_OPTIONS}
          placeholder="All types"
          value={c.filters.type ?? ''}
          onChange={(e) => c.setFilter('type', e.target.value)}
          containerClassName="w-full sm:w-48"
        />
      }
    />
  );
}
