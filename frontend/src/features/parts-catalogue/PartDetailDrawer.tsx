'use client';

import { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, Save } from 'lucide-react';
import { Drawer, Button, Badge, Input, Select, Switch, Spinner, ConfirmationDialog } from '@/components/ui';
import { EntitySelect } from '@/components/forms/EntitySelect';
import { RequirePermission } from '@/components/auth/RequirePermission';
import { DescriptionList } from '@/components/common/DescriptionList';
import { useApiResource } from '@/hooks/useApiResource';
import { useMutation } from '@/hooks/useMutation';
import { useAuth } from '@/hooks/useAuth';
import { sparePartOptions } from '@/features/shared/pickers';
import { partsService, type AlternateEntry } from '@/services/parts.service';
import type { SparePart } from '@/services/inventory.service';
import { formatMoney } from '@/lib/format';

type PartLike = SparePart & { isDiscontinued?: boolean; discontinuedNote?: string | null };

/** Per-part detail: master fields, approved alternates (add/remove), discontinue/restore. */
export function PartDetailDrawer({
  part,
  open,
  onClose,
  onChanged,
}: {
  part: PartLike | null;
  open: boolean;
  onClose: () => void;
  onChanged: () => void;
}) {
  const { can } = useAuth();
  const [altId, setAltId] = useState<string | null>(null);
  const [altNote, setAltNote] = useState('');
  const [removing, setRemoving] = useState<AlternateEntry | null>(null);
  const [confirmDiscontinue, setConfirmDiscontinue] = useState(false);

  // Pricing editor (admin-set original price + ongoing discount)
  const [salePrice, setSalePrice] = useState('');
  const [discType, setDiscType] = useState<'NONE' | 'FIXED' | 'PERCENT'>('NONE');
  const [discValue, setDiscValue] = useState('');
  const [gstRatePct, setGstRatePct] = useState('');
  const [gstInclusive, setGstInclusive] = useState(false);
  useEffect(() => {
    if (!open || !part) return;
    setSalePrice(part.salePrice != null ? String(part.salePrice) : '');
    setDiscType((part.offerDiscountType ?? 'NONE') as 'NONE' | 'FIXED' | 'PERCENT');
    setDiscValue(part.offerDiscountValue != null && Number(part.offerDiscountValue) > 0 ? String(part.offerDiscountValue) : '');
    setGstRatePct(part.gstRatePct != null && Number(part.gstRatePct) > 0 ? String(part.gstRatePct) : '');
    setGstInclusive(Boolean(part.priceGstInclusive));
  }, [open, part]);
  const pricePreview = useMemo(() => {
    const original = Number(salePrice || 0);
    const value = Number(discValue || 0);
    let discount = 0;
    if (discType === 'PERCENT') discount = (original * value) / 100;
    else if (discType === 'FIXED') discount = value;
    discount = Math.min(Math.max(0, discount), original);
    const selling = Math.max(0, original - discount);
    const gstPct = Number(gstRatePct || 0);
    let taxable = selling;
    let tax = 0;
    let total = selling;
    if (gstPct > 0) {
      if (gstInclusive) {
        taxable = selling / (1 + gstPct / 100);
        tax = selling - taxable;
      } else {
        tax = (selling * gstPct) / 100;
        total = selling + tax;
      }
    }
    return { original, discount, selling, gstPct, taxable, tax, total };
  }, [salePrice, discType, discValue, gstRatePct, gstInclusive]);
  const inr = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
  const savePricing = useMutation(
    () =>
      partsService.updatePart(part!.id, {
        salePrice: salePrice === '' ? undefined : Number(salePrice),
        offerDiscountType: discType,
        offerDiscountValue: discType === 'NONE' ? 0 : Number(discValue || 0),
        gstRatePct: gstRatePct === '' ? null : Number(gstRatePct),
        priceGstInclusive: gstInclusive,
      }),
    { successMessage: 'Pricing saved', onSuccess: () => onChanged() },
  );

  const alts = useApiResource<AlternateEntry[]>(
    () => (part ? partsService.listAlternates(part.id) : Promise.resolve([])),
    [part?.id, open],
  );

  const addAlt = useMutation(
    () => partsService.addAlternate(part!.id, { alternatePartId: altId!, note: altNote || undefined }),
    { successMessage: 'Alternate added', onSuccess: () => { setAltId(null); setAltNote(''); alts.reload(); } },
  );
  const removeAlt = useMutation((id: string) => partsService.removeAlternate(id), {
    successMessage: 'Alternate removed',
    onSuccess: () => alts.reload(),
  });
  const discontinue = useMutation(() => partsService.discontinuePart(part!.id), {
    successMessage: 'Part discontinued',
    onSuccess: () => { onChanged(); onClose(); },
  });
  const restore = useMutation(() => partsService.restorePart(part!.id), {
    successMessage: 'Part restored',
    onSuccess: () => { onChanged(); onClose(); },
  });

  if (!part) return null;

  return (
    <Drawer open={open} onClose={onClose} title={part.name} widthClassName="w-[min(30rem,92vw)]">
      <div className="flex flex-col gap-5 p-4">
        <DescriptionList
          items={[
            { label: 'Part code', value: part.partCode },
            { label: 'UOM', value: part.uom ?? '—' },
            { label: 'Category', value: part.partCategory ?? '—' },
            { label: 'HSN', value: part.hsnCode ?? '—' },
            { label: 'Sale price', value: formatMoney(part.salePrice) },
            {
              label: 'Status',
              value: part.isDiscontinued ? (
                <Badge tone="danger">Discontinued</Badge>
              ) : part.isActive === false ? (
                <Badge tone="neutral">Inactive</Badge>
              ) : (
                <Badge tone="success">Active</Badge>
              ),
            },
          ]}
        />
        {part.isDiscontinued && part.discontinuedNote && (
          <p className="rounded-md bg-warning-soft px-3 py-2 text-sm text-warning-ink">{part.discontinuedNote}</p>
        )}

        {can('inventory:write') && (
          <section className="flex flex-col gap-2 rounded-md bg-surface-sunken p-3">
            <h3 className="text-sm font-semibold text-ink">Pricing</h3>
            <Input
              label="Sale price (₹)"
              hint="Original price before any discount."
              type="number"
              min={0}
              step="0.01"
              value={salePrice}
              onChange={(e) => setSalePrice(e.target.value)}
            />
            <div className="grid grid-cols-2 gap-2">
              <Select
                label="Ongoing discount"
                options={[
                  { value: 'NONE', label: 'No discount' },
                  { value: 'FIXED', label: 'Fixed ₹ off' },
                  { value: 'PERCENT', label: '% off' },
                ]}
                value={discType}
                onChange={(e) => setDiscType(e.target.value as 'NONE' | 'FIXED' | 'PERCENT')}
              />
              <Input
                label={discType === 'PERCENT' ? 'Discount %' : 'Discount ₹'}
                type="number"
                min={0}
                step="0.01"
                value={discValue}
                onChange={(e) => setDiscValue(e.target.value)}
                disabled={discType === 'NONE'}
                error={savePricing.error?.fieldErrors?.offerDiscountValue}
              />
            </div>
            <div className="grid grid-cols-2 items-end gap-2">
              <Input
                label="GST %"
                hint="e.g. 18. Blank = none."
                type="number"
                min={0}
                max={100}
                step="0.01"
                value={gstRatePct}
                onChange={(e) => setGstRatePct(e.target.value)}
                error={savePricing.error?.fieldErrors?.gstRatePct}
              />
              <div className="pb-1">
                <Switch
                  label="GST-inclusive"
                  hint="On: price includes GST."
                  checked={gstInclusive}
                  onCheckedChange={setGstInclusive}
                />
              </div>
            </div>
            <div className="flex items-center justify-between rounded-md bg-surface px-3 py-2 shadow-neu-inset">
              <span className="text-sm text-ink-subtle">Customer pays{pricePreview.gstPct > 0 ? ' (incl. GST)' : ''}</span>
              <span className="text-sm font-semibold text-ink">
                {pricePreview.discount > 0 && <span className="mr-2 text-xs text-ink-subtle line-through">{inr(pricePreview.original)}</span>}
                {inr(pricePreview.total)}
              </span>
            </div>
            {pricePreview.gstPct > 0 && (
              <p className="text-xs text-ink-subtle">
                Taxable {inr(pricePreview.taxable)} + GST {inr(pricePreview.tax)} @ {pricePreview.gstPct}%{gstInclusive ? ' (included)' : ''}.
              </p>
            )}
            <Button size="sm" leftIcon={Save} loading={savePricing.loading} onClick={() => void savePricing.run()}>
              Save pricing
            </Button>
          </section>
        )}

        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-ink">Approved alternates</h3>
          {alts.loading ? (
            <Spinner />
          ) : alts.data && alts.data.length > 0 ? (
            <ul className="flex flex-col gap-2">
              {alts.data.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-2 rounded-md border border-border px-3 py-2">
                  <div className="min-w-0">
                    <span className="font-medium text-ink">{a.alternatePart?.name ?? a.alternatePartId}</span>
                    <span className="ml-2 text-xs text-ink-subtle">{a.alternatePart?.partCode}</span>
                    {a.alternatePart?.isDiscontinued && <Badge tone="danger" size="sm" className="ml-2">Discontinued</Badge>}
                    {a.note && <p className="text-xs text-ink-muted">{a.note}</p>}
                  </div>
                  <RequirePermission anyOf={['inventory:write']}>
                    <Button variant="ghost" size="sm" leftIcon={Trash2} onClick={() => setRemoving(a)}>
                      Remove
                    </Button>
                  </RequirePermission>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-muted">No alternates configured.</p>
          )}

          <RequirePermission anyOf={['inventory:write']}>
            <div className="mt-2 flex flex-col gap-2 rounded-md bg-surface-sunken p-3">
              <EntitySelect
                label="Add an alternate part"
                placeholder="Search a part…"
                value={altId}
                onChange={(v) => setAltId(v)}
                fetchOptions={sparePartOptions}
                error={addAlt.error?.fieldErrors?.alternatePartId}
              />
              <Input label="Note (optional)" value={altNote} onChange={(e) => setAltNote(e.target.value)} />
              <Button size="sm" leftIcon={Plus} disabled={!altId} loading={addAlt.loading} onClick={() => void addAlt.run()}>
                Add alternate
              </Button>
            </div>
          </RequirePermission>
        </section>

        {can('inventory:write') && (
          <section className="flex flex-col gap-2 border-t border-border pt-4">
            <h3 className="text-sm font-semibold text-ink">Lifecycle</h3>
            {part.isDiscontinued ? (
              <Button variant="secondary" loading={restore.loading} onClick={() => void restore.run()}>
                Restore part
              </Button>
            ) : (
              <Button variant="danger" onClick={() => setConfirmDiscontinue(true)}>
                Discontinue part
              </Button>
            )}
            <p className="text-xs text-ink-muted">
              Discontinuing preserves all historical records and blocks new usage; approved alternates remain available.
            </p>
          </section>
        )}
      </div>

      <ConfirmationDialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        onConfirm={async () => { if (removing) await removeAlt.run(removing.id); }}
        title="Remove alternate?"
        description="This removes the alternate-part link. Historical usage is unaffected."
        confirmLabel="Remove"
        destructive
      />
      <ConfirmationDialog
        open={confirmDiscontinue}
        onClose={() => setConfirmDiscontinue(false)}
        onConfirm={async () => { await discontinue.run(); }}
        title="Discontinue this part?"
        description="New usage will be blocked. Existing records and configured alternates are preserved."
        confirmLabel="Discontinue"
        destructive
      />
    </Drawer>
  );
}
