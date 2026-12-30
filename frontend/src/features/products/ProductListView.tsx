'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useListController } from '@/hooks/useListController';
import { ResourceList } from '@/components/data/ResourceList';
import { PageHeader } from '@/components/layout/PageHeader';
import { RequirePermission } from '@/components/auth/RequirePermission';
import { Button, Select, Badge, StatusBadge, type Column } from '@/components/ui';
import { productsService, type Product } from '@/services/products.service';
import { formatMoney } from '@/lib/format';
import { ProductFormModal } from './ProductFormModal';
import { ProductDetailDrawer } from './ProductDetailDrawer';

const SELLABLE_OPTIONS = [
  { value: 'true', label: 'Sellable only' },
  { value: 'false', label: 'All products' },
];

/** Product Master — finished sellable products (distinct from the parts master). */
export function ProductListView() {
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);

  const c = useListController<Product>((q) => productsService.list(q), {
    sortBy: 'name',
    sortDir: 'asc',
    searchable: true,
    initialFilters: { sellableOnly: 'true' },
  });

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = async (id: string) => {
    const p = await productsService.get(id);
    setEditing(p);
    setDetailId(null);
    setFormOpen(true);
  };

  const columns: Column<Product>[] = [
    {
      key: 'name',
      header: 'Product',
      primary: true,
      sortable: true,
      render: (r) => (
        <div className="flex flex-col">
          <span className="font-semibold text-ink">{r.name}</span>
          <span className="font-mono text-xs text-ink-subtle">{r.code}</span>
        </div>
      ),
    },
    { key: 'category', header: 'Category', hideOnMobile: true, render: (r) => r.category?.name ?? '—' },
    { key: 'mrp', header: 'MRP', align: 'right', hideOnMobile: true, render: (r) => formatMoney(r.mrp) },
    { key: 'listPrice', header: 'List price', align: 'right', render: (r) => formatMoney(r.listPrice) },
    {
      key: 'maxDiscountPct',
      header: 'Max disc.',
      align: 'right',
      hideOnMobile: true,
      render: (r) => (r.maxDiscountPct != null ? `${Number(r.maxDiscountPct)}%` : '—'),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) =>
        r.isDiscontinued ? (
          <StatusBadge value="DISCONTINUED" />
        ) : r.sellable ? (
          <Badge tone="success">Sellable</Badge>
        ) : (
          <Badge tone="neutral">Not sellable</Badge>
        ),
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Product master"
        description="Finished sellable products — chimneys, hobs, water heaters. Spare parts live in the Parts catalogue."
        actions={
          <RequirePermission anyOf={['product:write']}>
            <Button leftIcon={Plus} onClick={openCreate}>
              New product
            </Button>
          </RequirePermission>
        }
      />

      <ResourceList
        controller={c}
        columns={columns}
        rowKey={(r) => r.id}
        onRowClick={(r) => setDetailId(r.id)}
        searchable
        searchPlaceholder="Search products…"
        emptyTitle="No products"
        emptyDescription="Create a sellable product to get started."
        filters={
          <Select
            aria-label="Filter by sellable"
            options={SELLABLE_OPTIONS}
            value={c.filters.sellableOnly ?? 'true'}
            onChange={(e) => c.setFilter('sellableOnly', e.target.value)}
            containerClassName="w-full sm:w-44"
          />
        }
      />

      <ProductFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        product={editing}
        onSaved={() => c.reload()}
      />
      <ProductDetailDrawer
        open={detailId !== null}
        productId={detailId}
        onClose={() => setDetailId(null)}
        onChanged={() => c.reload()}
        onEdit={openEdit}
      />
    </div>
  );
}
