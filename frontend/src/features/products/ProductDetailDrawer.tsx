'use client';

import { useState } from 'react';
import { Plus, Trash2, Pencil, PackageX, PackageCheck } from 'lucide-react';
import { Drawer } from '@/components/ui/Drawer';
import { DescriptionList } from '@/components/common/DescriptionList';
import { EntitySelect, type EntityOption } from '@/components/forms/EntitySelect';
import { RequirePermission } from '@/components/auth/RequirePermission';
import { Button, Input, StatusBadge, Badge, LoadingState, ErrorState, EmptyState, IconButton } from '@/components/ui';
import { useApiResource } from '@/hooks/useApiResource';
import { useMutation } from '@/hooks/useMutation';
import { productsService } from '@/services/products.service';
import { sparePartOptions } from '@/features/shared/pickers';
import { formatMoney } from '@/lib/format';

interface Props {
  open: boolean;
  productId: string | null;
  onClose: () => void;
  onChanged: () => void;
  onEdit: (id: string) => void;
}

/** Side panel: a product's full attributes + its compatible spare parts (BOM). */
export function ProductDetailDrawer({ open, productId, onClose, onChanged, onEdit }: Props) {
  const [reloadKey, setReloadKey] = useState(0);
  const refresh = () => {
    setReloadKey((k) => k + 1);
    onChanged();
  };
  const detail = useApiResource(() => productsService.get(productId as string), [productId, reloadKey]);

  const [partId, setPartId] = useState<string | null>(null);
  const [partOpt, setPartOpt] = useState<EntityOption | null>(null);
  const [qty, setQty] = useState('1');

  const addPart = useMutation(
    () => productsService.addPart(productId as string, { sparePartId: partId as string, quantity: Number(qty) || 1 }),
    {
      successMessage: 'Compatible part linked',
      onSuccess: () => {
        setPartId(null);
        setPartOpt(null);
        setQty('1');
        refresh();
      },
    },
  );
  const removePart = useMutation((bomId: string) => productsService.removePart(productId as string, bomId), {
    successMessage: 'Part unlinked',
    onSuccess: refresh,
  });
  const discontinue = useMutation(() => productsService.discontinue(productId as string), {
    successMessage: 'Product discontinued',
    onSuccess: refresh,
  });
  const restore = useMutation(() => productsService.restore(productId as string), {
    successMessage: 'Product restored',
    onSuccess: refresh,
  });

  const p = detail.data;

  return (
    <Drawer open={open} onClose={onClose} title={p?.name ?? 'Product'} widthClassName="w-[min(32rem,94vw)]">
      {detail.loading && !p ? (
        <LoadingState label="Loading product…" />
      ) : detail.error || !p ? (
        <ErrorState onRetry={detail.reload} />
      ) : (
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm text-ink-muted">{p.code}</span>
            {p.sellable ? <Badge tone="success">Sellable</Badge> : <Badge tone="neutral">Not sellable</Badge>}
            {p.isDiscontinued && <StatusBadge value="DISCONTINUED" />}
            {!p.isActive && <Badge tone="neutral">Inactive</Badge>}
          </div>

          {p.description && <p className="text-sm text-ink-muted">{p.description}</p>}

          <DescriptionList
            columns={2}
            items={[
              { label: 'Category', value: p.category?.name ?? '—' },
              { label: 'Brand', value: p.brand?.name ?? '—' },
              { label: 'MRP', value: formatMoney(p.mrp) },
              { label: 'List price', value: formatMoney(p.listPrice) },
              { label: 'Min selling price', value: formatMoney(p.minSellingPrice) },
              { label: 'Max discount', value: p.maxDiscountPct != null ? `${Number(p.maxDiscountPct)}%` : '—' },
            ]}
          />

          <RequirePermission anyOf={['product:write']}>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" leftIcon={Pencil} onClick={() => onEdit(p.id)}>
                Edit
              </Button>
              {p.isDiscontinued ? (
                <Button variant="ghost" size="sm" leftIcon={PackageCheck} loading={restore.loading} onClick={() => restore.run()}>
                  Restore
                </Button>
              ) : (
                <Button variant="ghost" size="sm" leftIcon={PackageX} loading={discontinue.loading} onClick={() => discontinue.run()}>
                  Discontinue
                </Button>
              )}
            </div>
          </RequirePermission>

          {/* Compatible parts (BOM) */}
          <div className="border-t border-border pt-4">
            <h3 className="mb-3 text-sm font-semibold text-ink">Compatible spare parts</h3>
            {(p.boms?.length ?? 0) === 0 ? (
              <EmptyState title="No parts linked" description="Link the spare parts this product is built from or serviced with." />
            ) : (
              <ul className="flex flex-col gap-2">
                {p.boms!.map((b) => (
                  <li key={b.id} className="flex items-center justify-between gap-2 rounded-md bg-surface-sunken px-3 py-2">
                    <span className="min-w-0 truncate text-sm text-ink">
                      <span className="font-medium">{b.sparePart?.name ?? b.sparePartId}</span>
                      {b.sparePart?.partCode && <span className="ml-1 font-mono text-xs text-ink-subtle">{b.sparePart.partCode}</span>}
                      <span className="ml-2 text-xs text-ink-subtle">×{b.quantity}</span>
                    </span>
                    <RequirePermission anyOf={['product:write']}>
                      <IconButton
                        label="Unlink part"
                        variant="ghost"
                        icon={Trash2}
                        onClick={() => removePart.run(b.id)}
                        disabled={removePart.loading}
                      />
                    </RequirePermission>
                  </li>
                ))}
              </ul>
            )}

            <RequirePermission anyOf={['product:write']}>
              <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3">
                <EntitySelect
                  label="Link a compatible part"
                  placeholder="Search parts…"
                  value={partId}
                  selected={partOpt}
                  onChange={(v, opt) => {
                    setPartId(v);
                    setPartOpt(opt);
                  }}
                  fetchOptions={sparePartOptions}
                />
                <div className="flex items-end gap-2">
                  <Input label="Qty" type="number" min={1} value={qty} onChange={(e) => setQty(e.target.value)} containerClassName="w-24" />
                  <Button className="mb-0.5" variant="secondary" leftIcon={Plus} disabled={!partId} loading={addPart.loading} onClick={() => addPart.run()}>
                    Link part
                  </Button>
                </div>
              </div>
            </RequirePermission>
          </div>
        </div>
      )}
    </Drawer>
  );
}
