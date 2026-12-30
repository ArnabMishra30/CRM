'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useListController } from '@/hooks/useListController';
import { ResourceList } from '@/components/data/ResourceList';
import { RequirePermission } from '@/components/auth/RequirePermission';
import { Button, Badge, Select, type Column } from '@/components/ui';
import { partsService, type ProductModel } from '@/services/parts.service';
import { ModelCreateModal } from './ModelCreateModal';
import { ModelDetailDrawer } from './ModelDetailDrawer';

/** Product-model master: list, create, and a per-model drawer (BOM + e-catalogue). */
export function ModelsPanel() {
  const [creating, setCreating] = useState(false);
  const [selected, setSelected] = useState<ProductModel | null>(null);
  const c = useListController<ProductModel>((q) => partsService.listModels(q), { sortBy: 'code', sortDir: 'asc' });

  const columns: Column<ProductModel>[] = [
    {
      key: 'code',
      header: 'Model',
      primary: true,
      sortable: true,
      render: (r) => (
        <div className="flex flex-col">
          <span className="font-semibold text-ink">{r.name}</span>
          <span className="text-xs text-ink-subtle">{r.code}</span>
        </div>
      ),
    },
    { key: 'category', header: 'Category', hideOnMobile: true, render: (r) => r.category?.name ?? '—' },
    { key: 'brand', header: 'Brand', hideOnMobile: true, render: (r) => r.brand?.name ?? '—' },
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
        searchPlaceholder="Search models by code or name…"
        emptyTitle="No models found"
        onRowClick={(r) => setSelected(r)}
        actions={
          <RequirePermission anyOf={['inventory:write']}>
            <Button leftIcon={Plus} onClick={() => setCreating(true)}>
              New model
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
            placeholder="All models"
            value={c.filters.activeOnly ?? ''}
            onChange={(e) => c.setFilter('activeOnly', e.target.value)}
            containerClassName="w-full sm:w-44"
          />
        }
      />
      <ModelCreateModal open={creating} onClose={() => setCreating(false)} onSaved={() => c.reload()} />
      <ModelDetailDrawer model={selected} open={selected !== null} onClose={() => setSelected(null)} />
    </>
  );
}
