'use client';

import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Drawer, Button, Badge, Input, Spinner, ConfirmationDialog } from '@/components/ui';
import { EntitySelect } from '@/components/forms/EntitySelect';
import { RequirePermission } from '@/components/auth/RequirePermission';
import { DescriptionList } from '@/components/common/DescriptionList';
import { useApiResource } from '@/hooks/useApiResource';
import { useMutation } from '@/hooks/useMutation';
import { sparePartOptions } from '@/features/shared/pickers';
import { partsService, type ProductModel, type BomEntry, type ECatalogueDoc } from '@/services/parts.service';

/** Per-model detail: bill of materials (add/remove) and e-catalogue documents (add). */
export function ModelDetailDrawer({
  model,
  open,
  onClose,
}: {
  model: ProductModel | null;
  open: boolean;
  onClose: () => void;
}) {
  const [bomPartId, setBomPartId] = useState<string | null>(null);
  const [bomQty, setBomQty] = useState('1');
  const [removingBom, setRemovingBom] = useState<BomEntry | null>(null);
  const [docTitle, setDocTitle] = useState('');
  const [docVersion, setDocVersion] = useState('');

  const bom = useApiResource<BomEntry[]>(() => (model ? partsService.listBom(model.id) : Promise.resolve([])), [model?.id, open]);
  const docs = useApiResource<ECatalogueDoc[]>(() => (model ? partsService.listEcatalogue(model.id) : Promise.resolve([])), [model?.id, open]);

  const addBom = useMutation(
    () => partsService.addBom(model!.id, { sparePartId: bomPartId!, quantity: Number(bomQty) || 1 }),
    { successMessage: 'Part added to BOM', onSuccess: () => { setBomPartId(null); setBomQty('1'); bom.reload(); } },
  );
  const removeBom = useMutation((id: string) => partsService.removeBom(id), {
    successMessage: 'Removed from BOM',
    onSuccess: () => bom.reload(),
  });
  const addDoc = useMutation(
    () => partsService.addEcatalogue(model!.id, { title: docTitle, version: docVersion || undefined }),
    { successMessage: 'Document added', onSuccess: () => { setDocTitle(''); setDocVersion(''); docs.reload(); } },
  );

  if (!model) return null;

  return (
    <Drawer open={open} onClose={onClose} title={model.name} widthClassName="w-[min(32rem,94vw)]">
      <div className="flex flex-col gap-5 p-4">
        <DescriptionList
          items={[
            { label: 'Model code', value: model.code },
            { label: 'Category', value: model.category?.name ?? '—' },
            { label: 'Brand', value: model.brand?.name ?? '—' },
            { label: 'Status', value: model.isActive === false ? <Badge tone="neutral">Inactive</Badge> : <Badge tone="success">Active</Badge> },
          ]}
        />

        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-ink">Bill of materials</h3>
          {bom.loading ? (
            <Spinner />
          ) : bom.data && bom.data.length > 0 ? (
            <ul className="flex flex-col gap-2">
              {bom.data.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-2 rounded-md border border-border px-3 py-2">
                  <div className="min-w-0">
                    <span className="font-medium text-ink">{b.sparePart?.name ?? b.sparePartId}</span>
                    <span className="ml-2 text-xs text-ink-subtle">{b.sparePart?.partCode}</span>
                    {b.sparePart?.isDiscontinued && <Badge tone="danger" size="sm" className="ml-2">Discontinued</Badge>}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm text-ink-muted">×{b.quantity}</span>
                    <RequirePermission anyOf={['inventory:write']}>
                      <Button variant="ghost" size="sm" leftIcon={Trash2} onClick={() => setRemovingBom(b)}>
                        Remove
                      </Button>
                    </RequirePermission>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-muted">No BOM entries yet.</p>
          )}

          <RequirePermission anyOf={['inventory:write']}>
            <div className="mt-2 flex flex-col gap-2 rounded-md bg-surface-sunken p-3 sm:flex-row sm:items-end">
              <div className="flex-1">
                <EntitySelect label="Add a part" placeholder="Search a part…" value={bomPartId} onChange={(v) => setBomPartId(v)} fetchOptions={sparePartOptions} error={addBom.error?.fieldErrors?.sparePartId} />
              </div>
              <Input label="Qty" type="number" min={1} value={bomQty} onChange={(e) => setBomQty(e.target.value)} containerClassName="sm:w-24" />
              <Button size="sm" leftIcon={Plus} disabled={!bomPartId} loading={addBom.loading} onClick={() => void addBom.run()}>
                Add
              </Button>
            </div>
          </RequirePermission>
        </section>

        <section className="flex flex-col gap-2 border-t border-border pt-4">
          <h3 className="text-sm font-semibold text-ink">E-catalogue documents</h3>
          {docs.loading ? (
            <Spinner />
          ) : docs.data && docs.data.length > 0 ? (
            <ul className="flex flex-col gap-2">
              {docs.data.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-2 rounded-md border border-border px-3 py-2">
                  <span className="font-medium text-ink">{d.title}</span>
                  {d.version && <Badge tone="info" size="sm">v{d.version}</Badge>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-muted">No documents yet.</p>
          )}

          <RequirePermission anyOf={['inventory:write']}>
            <div className="mt-2 flex flex-col gap-2 rounded-md bg-surface-sunken p-3 sm:flex-row sm:items-end">
              <Input label="Document title" value={docTitle} onChange={(e) => setDocTitle(e.target.value)} containerClassName="flex-1" error={addDoc.error?.fieldErrors?.title} />
              <Input label="Version" value={docVersion} onChange={(e) => setDocVersion(e.target.value)} containerClassName="sm:w-28" />
              <Button size="sm" leftIcon={Plus} disabled={!docTitle} loading={addDoc.loading} onClick={() => void addDoc.run()}>
                Add
              </Button>
            </div>
          </RequirePermission>
        </section>
      </div>

      <ConfirmationDialog
        open={removingBom !== null}
        onClose={() => setRemovingBom(null)}
        onConfirm={async () => { if (removingBom) await removeBom.run(removingBom.id); }}
        title="Remove from BOM?"
        description="This removes the part from this model's bill of materials."
        confirmLabel="Remove"
        destructive
      />
    </Drawer>
  );
}
