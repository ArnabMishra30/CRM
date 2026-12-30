'use client';

import { useEffect, useMemo, useState } from 'react';
import { FormModal } from '@/components/forms/FormModal';
import { Input, Textarea, Select, Switch, type SelectOption } from '@/components/ui';
import { useApiResource } from '@/hooks/useApiResource';
import { useMutation } from '@/hooks/useMutation';
import { productsService, type Product, type ProductInput } from '@/services/products.service';
import { financeConfigService } from '@/services/financeConfig.service';

interface Props {
  open: boolean;
  onClose: () => void;
  /** When set, the modal edits this product; otherwise it creates one. */
  product?: Product | null;
  onSaved: (p: Product) => void;
}

const EMPTY = {
  code: '',
  name: '',
  description: '',
  sellable: true,
  mrp: '',
  listPrice: '',
  minSellingPrice: '',
  maxDiscountPct: '',
  offerDiscountType: 'NONE' as 'NONE' | 'FIXED' | 'PERCENT',
  offerDiscountValue: '',
  gstRatePct: '',
  priceGstInclusive: false,
  gstTaxConfigId: '',
};

const DISCOUNT_OPTIONS = [
  { value: 'NONE', label: 'No discount' },
  { value: 'FIXED', label: 'Fixed ₹ off' },
  { value: 'PERCENT', label: '% off' },
];

const inr = (n: number) =>
  `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

/**
 * Create or edit a sellable finished product. Pricing guard-rails (minimum
 * selling price, maximum discount %) and the GST tax config are what the sales
 * flow enforces later. Category/brand taxonomy is managed under Parts catalogue
 * → Models (no directory endpoint exists here, so we don't invent a picker).
 */
export function ProductFormModal({ open, onClose, product, onSaved }: Props) {
  const editing = Boolean(product);
  const [form, setForm] = useState({ ...EMPTY });
  const gst = useApiResource(() => financeConfigService.gstConfigs(), [open]);

  useEffect(() => {
    if (!open) return;
    if (product) {
      setForm({
        code: product.code ?? '',
        name: product.name ?? '',
        description: product.description ?? '',
        sellable: product.sellable ?? true,
        mrp: product.mrp != null ? String(product.mrp) : '',
        listPrice: product.listPrice != null ? String(product.listPrice) : '',
        minSellingPrice: product.minSellingPrice != null ? String(product.minSellingPrice) : '',
        maxDiscountPct: product.maxDiscountPct != null ? String(product.maxDiscountPct) : '',
        offerDiscountType: (product.offerDiscountType ?? 'NONE') as 'NONE' | 'FIXED' | 'PERCENT',
        offerDiscountValue:
          product.offerDiscountValue != null && Number(product.offerDiscountValue) > 0 ? String(product.offerDiscountValue) : '',
        gstRatePct: product.gstRatePct != null && Number(product.gstRatePct) > 0 ? String(product.gstRatePct) : '',
        priceGstInclusive: Boolean(product.priceGstInclusive),
        gstTaxConfigId: product.gstTaxConfigId ?? '',
      });
    } else {
      setForm({ ...EMPTY });
    }
  }, [open, product]);

  const gstOptions = useMemo<SelectOption[]>(
    () => (gst.data ?? []).map((g) => ({ value: g.id, label: g.name })),
    [gst.data],
  );

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  // Live "original → discount → selling price (+GST)" preview, mirroring the server engine.
  const preview = useMemo(() => {
    const original = Number(form.listPrice || form.mrp || 0);
    const value = Number(form.offerDiscountValue || 0);
    let discount = 0;
    if (form.offerDiscountType === 'PERCENT') discount = (original * value) / 100;
    else if (form.offerDiscountType === 'FIXED') discount = value;
    discount = Math.min(Math.max(0, discount), original);
    const selling = Math.max(0, original - discount);
    const gstPct = Number(form.gstRatePct || 0);
    let taxable = selling;
    let tax = 0;
    let total = selling;
    if (gstPct > 0) {
      if (form.priceGstInclusive) {
        taxable = selling / (1 + gstPct / 100);
        tax = selling - taxable;
        total = selling;
      } else {
        taxable = selling;
        tax = (selling * gstPct) / 100;
        total = selling + tax;
      }
    }
    return { original, discount, selling, gstPct, taxable, tax, total };
  }, [form.listPrice, form.mrp, form.offerDiscountType, form.offerDiscountValue, form.gstRatePct, form.priceGstInclusive]);

  const save = useMutation(
    () => {
      const payload: ProductInput = {
        name: form.name.trim(),
        description: form.description.trim() || undefined,
        sellable: form.sellable,
        mrp: form.mrp === '' ? undefined : form.mrp,
        listPrice: form.listPrice === '' ? undefined : form.listPrice,
        minSellingPrice: form.minSellingPrice === '' ? undefined : form.minSellingPrice,
        maxDiscountPct: form.maxDiscountPct === '' ? undefined : form.maxDiscountPct,
        offerDiscountType: form.offerDiscountType,
        offerDiscountValue: form.offerDiscountType === 'NONE' ? 0 : form.offerDiscountValue === '' ? 0 : form.offerDiscountValue,
        gstRatePct: form.gstRatePct === '' ? null : form.gstRatePct,
        priceGstInclusive: form.priceGstInclusive,
        gstTaxConfigId: form.gstTaxConfigId || undefined,
      };
      if (editing) return productsService.update(product!.id, payload);
      return productsService.create({ ...payload, code: form.code.trim() });
    },
    {
      successMessage: editing ? 'Product updated' : 'Product created',
      onSuccess: (p) => {
        onSaved(p);
        onClose();
      },
    },
  );

  const fieldError = (name: string) => save.error?.fieldErrors?.[name];

  return (
    <FormModal
      open={open}
      onClose={onClose}
      title={editing ? `Edit ${product?.name ?? 'product'}` : 'New sellable product'}
      description="Prices are demonstration guard-rails your business configures; the sale flow enforces them."
      size="lg"
      submitLabel={editing ? 'Save changes' : 'Create product'}
      submitting={save.loading}
      error={save.error}
      onSubmit={(e) => {
        e.preventDefault();
        void save.run();
      }}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {!editing && (
          <Input
            label="Product code / SKU"
            required
            value={form.code}
            onChange={(e) => set('code', e.target.value)}
            placeholder="e.g. CH-90-DLX"
            error={fieldError('code')}
          />
        )}
        <Input
          label="Product name"
          required
          value={form.name}
          onChange={(e) => set('name', e.target.value)}
          placeholder="e.g. Auto-Clean Chimney 90cm"
          error={fieldError('name')}
          containerClassName={editing ? 'sm:col-span-2' : undefined}
        />
      </div>

      <Textarea
        label="Description"
        value={form.description}
        onChange={(e) => set('description', e.target.value)}
        rows={2}
        placeholder="Short description shown on the customer quotation."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          label="MRP (₹)"
          type="number"
          min={0}
          step="0.01"
          value={form.mrp}
          onChange={(e) => set('mrp', e.target.value)}
          error={fieldError('mrp')}
        />
        <Input
          label="List price (₹)"
          hint="The actual price offered before any discount."
          type="number"
          min={0}
          step="0.01"
          value={form.listPrice}
          onChange={(e) => set('listPrice', e.target.value)}
          error={fieldError('listPrice')}
        />
        <Input
          label="Minimum selling price (₹)"
          hint="Offer price can't go below this without an override."
          type="number"
          min={0}
          step="0.01"
          value={form.minSellingPrice}
          onChange={(e) => set('minSellingPrice', e.target.value)}
          error={fieldError('minSellingPrice')}
        />
        <Input
          label="Max discount (%)"
          hint="Largest discount a technician may apply."
          type="number"
          min={0}
          max={100}
          step="0.01"
          value={form.maxDiscountPct}
          onChange={(e) => set('maxDiscountPct', e.target.value)}
          error={fieldError('maxDiscountPct')}
        />
      </div>

      {/* Ongoing discount → what the customer sees on the catalogue and bill */}
      <div className="rounded-lg bg-surface-sunken p-3">
        <p className="mb-2 text-sm font-semibold text-ink">Ongoing discount</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Select
            label="Discount"
            options={DISCOUNT_OPTIONS}
            value={form.offerDiscountType}
            onChange={(e) => set('offerDiscountType', e.target.value as 'NONE' | 'FIXED' | 'PERCENT')}
          />
          <Input
            label={form.offerDiscountType === 'PERCENT' ? 'Discount %' : 'Discount ₹'}
            type="number"
            min={0}
            step="0.01"
            value={form.offerDiscountValue}
            onChange={(e) => set('offerDiscountValue', e.target.value)}
            disabled={form.offerDiscountType === 'NONE'}
            error={fieldError('offerDiscountValue')}
          />
        </div>
        <p className="mt-2 text-xs text-ink-subtle">Selling price is the list price minus this discount.</p>
      </div>

      {/* GST on this item */}
      <div className="rounded-lg bg-surface-sunken p-3">
        <p className="mb-2 text-sm font-semibold text-ink">GST</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            label="GST %"
            hint="e.g. 18. Leave blank to use the HSN config below."
            type="number"
            min={0}
            max={100}
            step="0.01"
            value={form.gstRatePct}
            onChange={(e) => set('gstRatePct', e.target.value)}
            error={fieldError('gstRatePct')}
          />
          <div className="flex items-end pb-1">
            <Switch
              label="Price is GST-inclusive"
              hint="On: prices above already include GST. Off: GST is added on the bill."
              checked={form.priceGstInclusive}
              onCheckedChange={(v) => set('priceGstInclusive', v)}
            />
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between rounded-md bg-surface px-3 py-2 shadow-neu-inset">
          <div className="text-sm">
            <span className="text-ink-subtle">Customer pays{preview.gstPct > 0 ? ' (incl. GST)' : ''}</span>
            {preview.discount > 0 && preview.original > 0 && (
              <span className="ml-2 text-xs text-ink-subtle line-through">{inr(preview.original)}</span>
            )}
          </div>
          <div className="text-right">
            <span className="text-lg font-semibold text-ink">{inr(preview.total)}</span>
            {preview.discount > 0 && <span className="ml-2 text-xs font-medium text-success-ink">save {inr(preview.discount)}</span>}
          </div>
        </div>
        {preview.gstPct > 0 && (
          <p className="mt-1 text-xs text-ink-subtle">
            Taxable {inr(preview.taxable)} + GST {inr(preview.tax)} @ {preview.gstPct}%{form.priceGstInclusive ? ' (already included)' : ''}.
          </p>
        )}
        <div className="mt-3">
          <Select
            label="HSN GST configuration (optional)"
            placeholder={gst.loading ? 'Loading…' : 'Use HSN-based GST instead'}
            options={gstOptions}
            value={form.gstTaxConfigId}
            onChange={(e) => set('gstTaxConfigId', e.target.value)}
            hint="Used only when GST % above is blank. Manage configs under Finance config."
            error={fieldError('gstTaxConfigId')}
          />
        </div>
      </div>

      <Switch
        label="Sellable"
        hint="When on, this product can be quoted and sold by the field team."
        checked={form.sellable}
        onCheckedChange={(v) => set('sellable', v)}
      />
    </FormModal>
  );
}
