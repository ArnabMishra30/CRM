'use client';

import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { FormModal } from '@/components/forms/FormModal';
import { Input, Select, Textarea, Checkbox, IconButton } from '@/components/ui';
import { EntitySelect, type EntityOption } from '@/components/forms/EntitySelect';
import { useAuth } from '@/hooks/useAuth';
import { useMutation } from '@/hooks/useMutation';
import { salesService, type LineInput, type Quotation, type SaleItemKind, type DiscountType } from '@/services/sales.service';
import { customerOptions, technicianOptions, sellableProductOptions, sparePartOptions } from '@/features/shared/pickers';

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated: (q: Quotation) => void;
  /** Prefill (e.g. launched from a complaint/visit). */
  fixedCustomerId?: string | null;
  fixedCustomerLabel?: string | null;
  complaintId?: string | null;
  visitId?: string | null;
}

interface LineDraft {
  key: string;
  itemKind: SaleItemKind;
  itemId: string | null;
  itemOpt: EntityOption | null;
  quantity: string;
  discountType: DiscountType;
  discountValue: string;
}

const KIND_OPTIONS = [
  { value: 'PRODUCT', label: 'Product' },
  { value: 'SPARE_PART', label: 'Spare part' },
];
const DISCOUNT_OPTIONS = [
  { value: 'NONE', label: 'No discount' },
  { value: 'PERCENT', label: 'Percent %' },
  { value: 'FIXED', label: 'Fixed ₹/unit' },
];

let keySeq = 0;
const newLine = (): LineDraft => ({
  key: `l${keySeq++}`,
  itemKind: 'PRODUCT',
  itemId: null,
  itemOpt: null,
  quantity: '1',
  discountType: 'NONE',
  discountValue: '',
});

/**
 * Build a customer quotation: add product / spare-part lines with an optional
 * discount. The backend prices every line from the item master (list price,
 * discount guard-rails, GST) and returns the frozen snapshot — the client never
 * sets the price.
 */
export function QuotationBuilderModal({ open, onClose, onCreated, fixedCustomerId, fixedCustomerLabel, complaintId, visitId }: Props) {
  const { session } = useAuth();
  const isGlobal = session?.scopes?.global === true;

  const [customerId, setCustomerId] = useState<string | null>(null);
  const [customerOpt, setCustomerOpt] = useState<EntityOption | null>(null);
  const [technicianId, setTechnicianId] = useState<string | null>(null);
  const [technicianOpt, setTechnicianOpt] = useState<EntityOption | null>(null);
  const [lines, setLines] = useState<LineDraft[]>([newLine()]);
  const [validUntil, setValidUntil] = useState('');
  const [notes, setNotes] = useState('');
  const [interState, setInterState] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCustomerId(fixedCustomerId ?? null);
    setCustomerOpt(fixedCustomerId ? { value: fixedCustomerId, label: fixedCustomerLabel ?? 'Customer' } : null);
    setTechnicianId(null);
    setTechnicianOpt(null);
    setLines([newLine()]);
    setValidUntil('');
    setNotes('');
    setInterState(false);
  }, [open, fixedCustomerId, fixedCustomerLabel]);

  const setLine = (key: string, patch: Partial<LineDraft>) =>
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const addLine = () => setLines((ls) => [...ls, newLine()]);
  const removeLine = (key: string) => setLines((ls) => (ls.length > 1 ? ls.filter((l) => l.key !== key) : ls));

  const create = useMutation(
    () => {
      const payloadLines: LineInput[] = lines
        .filter((l) => l.itemId)
        .map((l) => ({
          itemKind: l.itemKind,
          productModelId: l.itemKind === 'PRODUCT' ? (l.itemId as string) : undefined,
          sparePartId: l.itemKind === 'SPARE_PART' ? (l.itemId as string) : undefined,
          quantity: Number(l.quantity) || 1,
          discountType: l.discountType,
          discountValue: l.discountType === 'NONE' ? undefined : l.discountValue || 0,
        }));
      return salesService.createQuotation({
        customerId: customerId as string,
        technicianId: isGlobal ? technicianId ?? undefined : undefined,
        complaintId: complaintId ?? undefined,
        visitId: visitId ?? undefined,
        validUntil: validUntil ? new Date(validUntil).toISOString() : undefined,
        notes: notes.trim() || undefined,
        interState,
        lines: payloadLines,
      });
    },
    {
      successMessage: 'Quotation created',
      onSuccess: (q) => {
        onCreated(q);
        onClose();
      },
    },
  );

  const fieldError = (name: string) => create.error?.fieldErrors?.[name];
  const readyLines = lines.filter((l) => l.itemId).length;
  const canSubmit = Boolean(customerId) && readyLines > 0 && (!isGlobal || Boolean(technicianId));

  return (
    <FormModal
      open={open}
      onClose={onClose}
      title="New quotation"
      description="Add the products or spare parts to offer. Prices and tax are computed by the server."
      size="lg"
      submitLabel="Create quotation"
      submitting={create.loading}
      error={create.error}
      onSubmit={(e) => {
        e.preventDefault();
        if (canSubmit) void create.run();
      }}
    >
      <EntitySelect
        label="Customer"
        required
        placeholder="Search customers…"
        value={customerId}
        selected={customerOpt}
        onChange={(v, opt) => {
          setCustomerId(v);
          setCustomerOpt(opt);
        }}
        fetchOptions={customerOptions}
        disabled={Boolean(fixedCustomerId)}
        error={fieldError('customerId')}
      />

      {isGlobal && (
        <EntitySelect
          label="Technician"
          required
          placeholder="Search technicians…"
          value={technicianId}
          selected={technicianOpt}
          onChange={(v, opt) => {
            setTechnicianId(v);
            setTechnicianOpt(opt);
          }}
          fetchOptions={technicianOptions}
          hint="The technician this quotation belongs to."
          error={fieldError('technicianId')}
        />
      )}

      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-ink">Items</span>
          <button type="button" onClick={addLine} className="focus-ring inline-flex items-center gap-1 rounded-md px-2 py-1 text-sm font-medium text-primary hover:underline">
            <Plus className="h-4 w-4" /> Add item
          </button>
        </div>

        {lines.map((l, idx) => (
          <div key={l.key} className="flex flex-col gap-2 rounded-lg bg-surface-sunken p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wide text-ink-subtle">Item {idx + 1}</span>
              {lines.length > 1 && (
                <IconButton label="Remove item" variant="ghost" icon={Trash2} onClick={() => removeLine(l.key)} />
              )}
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Select
                label="Type"
                options={KIND_OPTIONS}
                value={l.itemKind}
                onChange={(e) => setLine(l.key, { itemKind: e.target.value as SaleItemKind, itemId: null, itemOpt: null })}
              />
              <EntitySelect
                label={l.itemKind === 'PRODUCT' ? 'Product' : 'Spare part'}
                placeholder={l.itemKind === 'PRODUCT' ? 'Search products…' : 'Search parts…'}
                value={l.itemId}
                selected={l.itemOpt}
                onChange={(v, opt) => setLine(l.key, { itemId: v, itemOpt: opt })}
                fetchOptions={l.itemKind === 'PRODUCT' ? sellableProductOptions : sparePartOptions}
              />
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <Input label="Qty" type="number" min={1} value={l.quantity} onChange={(e) => setLine(l.key, { quantity: e.target.value })} />
              <Select
                label="Discount"
                options={DISCOUNT_OPTIONS}
                value={l.discountType}
                onChange={(e) => setLine(l.key, { discountType: e.target.value as DiscountType })}
              />
              <Input
                label={l.discountType === 'PERCENT' ? 'Discount %' : 'Discount ₹/unit'}
                type="number"
                min={0}
                step="0.01"
                value={l.discountValue}
                onChange={(e) => setLine(l.key, { discountValue: e.target.value })}
                disabled={l.discountType === 'NONE'}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input label="Valid until (optional)" type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
        <div className="flex items-end pb-2">
          <Checkbox label="Inter-state (IGST)" checked={interState} onChange={(e) => setInterState(e.target.checked)} />
        </div>
      </div>
      <Textarea label="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
    </FormModal>
  );
}
