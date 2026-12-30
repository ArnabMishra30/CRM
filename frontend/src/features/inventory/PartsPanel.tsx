'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useListController } from '@/hooks/useListController';
import { ResourceList } from '@/components/data/ResourceList';
import { RequirePermission } from '@/components/auth/RequirePermission';
import { Button, Select, Badge, type Column } from '@/components/ui';
import { inventoryService, type SparePart } from '@/services/inventory.service';
import { formatMoney } from '@/lib/format';
import { NewPartModal } from './NewPartModal';

export function PartsPanel() {
  const [creating, setCreating] = useState(false);
  const c = useListController<SparePart>((q) => inventoryService.listParts(q), { sortBy: 'partCode', sortDir: 'asc' });

  const columns: Column<SparePart>[] = [
    {
      key: 'partCode',
      header: 'Part',
      primary: true,
      sortable: true,
      render: (r) => (
        <div className="flex flex-col">
          <span className="font-semibold text-ink">{r.name}</span>
          <span className="text-xs text-ink-subtle">{r.partCode}</span>
        </div>
      ),
    },
    { key: 'uom', header: 'UOM', hideOnMobile: true, render: (r) => r.uom ?? '—' },
    { key: 'partCategory', header: 'Category', hideOnMobile: true, render: (r) => r.partCategory ?? '—' },
    { key: 'salePrice', header: 'Sale price', align: 'right', render: (r) => formatMoney(r.salePrice) },
    {
      key: 'isActive',
      header: 'Status',
      render: (r) => (r.isActive === false ? <Badge tone="neutral">Inactive</Badge> : <Badge tone="success">Active</Badge>),
    },
  ];

  return (
    <>
      <ResourceList
        controller={c}
        columns={columns}
        rowKey={(r) => r.id}
        searchPlaceholder="Search parts by code or name…"
        emptyTitle="No parts found"
        actions={
          <RequirePermission anyOf={['inventory:write']}>
            <Button leftIcon={Plus} onClick={() => setCreating(true)}>
              New part
            </Button>
          </RequirePermission>
        }
        filters={
          <Select
            aria-label="Filter by status"
            options={[
              { value: 'true', label: 'Active only' },
              { value: 'false', label: 'Include inactive' },
            ]}
            placeholder="All parts"
            value={c.filters.activeOnly ?? ''}
            onChange={(e) => c.setFilter('activeOnly', e.target.value)}
            containerClassName="w-full sm:w-44"
          />
        }
      />
      <NewPartModal open={creating} onClose={() => setCreating(false)} onSaved={() => c.reload()} />
    </>
  );
}
