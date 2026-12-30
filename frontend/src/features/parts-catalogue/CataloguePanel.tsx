'use client';

import { useListController } from '@/hooks/useListController';
import { ResourceList } from '@/components/data/ResourceList';
import { Badge, Select, type Column } from '@/components/ui';
import { partsService, type CatalogueItem } from '@/services/parts.service';
import { formatNumber } from '@/lib/format';

/**
 * Unified e-catalogue search: part details, on-hand stock, compatible models and
 * approved alternates, with discontinued items clearly flagged (and optionally
 * hidden). Backed by GET /parts/catalogue.
 */
export function CataloguePanel() {
  const c = useListController<CatalogueItem>((q) => partsService.catalogue(q), { pageSize: 20 });

  const columns: Column<CatalogueItem>[] = [
    {
      key: 'partCode',
      header: 'Part',
      primary: true,
      render: (r) => (
        <div className="flex min-w-0 flex-col">
          <span className="flex items-center gap-2 font-semibold text-ink">
            {r.name}
            {r.isDiscontinued && <Badge tone="danger" size="sm">Discontinued</Badge>}
          </span>
          <span className="text-xs text-ink-subtle">
            {r.partCode}
            {r.partCategory ? ` · ${r.partCategory}` : ''}
            {r.hsnCode ? ` · HSN ${r.hsnCode}` : ''}
          </span>
          {r.isDiscontinued && r.discontinuedNote && <span className="mt-0.5 text-xs text-warning-ink">{r.discontinuedNote}</span>}
        </div>
      ),
    },
    {
      key: 'stockOnHand',
      header: 'On hand',
      align: 'right',
      render: (r) => formatNumber(r.stockOnHand ?? 0),
    },
    {
      key: 'models',
      header: 'Compatible models',
      hideOnMobile: true,
      render: (r) =>
        r.models && r.models.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {r.models.slice(0, 3).map((m) => (
              <Badge key={m.id} tone="neutral" size="sm">{m.code}</Badge>
            ))}
            {r.models.length > 3 && <span className="text-xs text-ink-subtle">+{r.models.length - 3}</span>}
          </div>
        ) : (
          <span className="text-ink-subtle">—</span>
        ),
    },
    {
      key: 'alternates',
      header: 'Alternates',
      hideOnMobile: true,
      render: (r) =>
        r.alternates && r.alternates.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {r.alternates.map((a) => (
              <Badge key={a.id} tone="info" size="sm">{a.partCode}</Badge>
            ))}
          </div>
        ) : (
          <span className="text-ink-subtle">—</span>
        ),
    },
  ];

  return (
    <ResourceList
      controller={c}
      columns={columns}
      rowKey={(r) => r.id}
      searchPlaceholder="Search the catalogue…"
      emptyTitle="No catalogue items"
      emptyDescription="Try a different search, or include discontinued parts."
      filters={
        <Select
          aria-label="Discontinued parts"
          options={[
            { value: '', label: 'Hide discontinued' },
            { value: 'true', label: 'Include discontinued' },
          ]}
          value={c.filters.includeDiscontinued ?? ''}
          onChange={(e) => c.setFilter('includeDiscontinued', e.target.value)}
          containerClassName="w-full sm:w-52"
        />
      }
    />
  );
}
