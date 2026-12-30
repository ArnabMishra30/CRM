'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import { useApiResource } from '@/hooks/useApiResource';
import { Card, DataTable, Button, Badge, type Column } from '@/components/ui';
import { EntitySelect, type EntityOption } from '@/components/forms/EntitySelect';
import { Input } from '@/components/ui';
import { inventoryService, type StockBalance } from '@/services/inventory.service';
import { sparePartOptions } from '@/features/shared/pickers';

export function BalancesPanel() {
  const [locationId, setLocationId] = useState('');
  const [partId, setPartId] = useState<string | null>(null);
  const [partOpt, setPartOpt] = useState<EntityOption | null>(null);

  const resource = useApiResource(
    () => inventoryService.balances({ locationId: locationId || undefined, sparePartId: partId || undefined }),
    [locationId, partId],
  );

  const rows = resource.data ?? [];
  const hasFilters = Boolean(locationId || partId);

  const columns: Column<StockBalance>[] = [
    {
      key: 'part',
      header: 'Part',
      primary: true,
      render: (r) => (
        <div className="flex flex-col">
          <span className="font-medium text-ink">{r.sparePart?.name ?? '—'}</span>
          <span className="text-xs text-ink-subtle">{r.sparePart?.partCode ?? r.sparePartId.slice(0, 8)}</span>
        </div>
      ),
    },
    {
      key: 'location',
      header: 'Location',
      render: (r) => {
        const l = r.location ?? r.inventoryLocation;
        return l ? `${l.name} (${l.code})` : r.inventoryLocationId.slice(0, 8);
      },
    },
    { key: 'condition', header: 'Condition', render: (r) => <Badge tone="neutral">{r.condition}</Badge> },
    { key: 'quantity', header: 'On hand', align: 'right', render: (r) => <span className="font-semibold tabular-nums">{r.quantity}</span> },
    { key: 'reservedQuantity', header: 'Reserved', align: 'right', render: (r) => <span className="tabular-nums text-ink-muted">{r.reservedQuantity}</span> },
  ];

  return (
    <Card padding="none" className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-end">
        <Input
          label="Location ID"
          value={locationId}
          onChange={(e) => setLocationId(e.target.value)}
          placeholder="Filter by location id"
          containerClassName="w-full sm:w-64"
        />
        <div className="w-full sm:w-72">
          <EntitySelect
            label="Part"
            placeholder="Filter by part…"
            value={partId}
            selected={partOpt}
            onChange={(v, opt) => {
              setPartId(v);
              setPartOpt(opt);
            }}
            fetchOptions={sparePartOptions}
          />
        </div>
        {hasFilters && (
          <Button
            variant="ghost"
            size="sm"
            leftIcon={X}
            onClick={() => {
              setLocationId('');
              setPartId(null);
              setPartOpt(null);
            }}
          >
            Clear
          </Button>
        )}
      </div>
      <div className="p-2 sm:p-3">
        <DataTable<StockBalance>
          columns={columns}
          data={rows}
          rowKey={(r) => r.id}
          loading={resource.loading}
          error={Boolean(resource.error)}
          onRetry={resource.reload}
          emptyTitle="No stock balances"
          emptyDescription="No balances match the current filters."
        />
      </div>
    </Card>
  );
}
