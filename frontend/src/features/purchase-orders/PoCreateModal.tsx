'use client';

import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { FormModal } from '@/components/forms/FormModal';
import { EntitySelect, type EntityOption } from '@/components/forms/EntitySelect';
import { Input, Select, Button } from '@/components/ui';
import { useMutation } from '@/hooks/useMutation';
import { ApiError } from '@/lib/api-error';
import { purchaseOrdersService, type PurchaseOrder, type PoType } from '@/services/purchaseOrders.service';
import { inventoryLocationOptions, sparePartOptions } from '@/features/shared/pickers';

interface LineDraft {
  partId: string | null;
  partOpt: EntityOption | null;
  quantity: string;
  note: string;
}

const emptyLine = (): LineDraft => ({ partId: null, partOpt: null, quantity: '1', note: '' });

const TYPE_OPTIONS = [
  { value: 'MSL', label: 'MSL (minimum stock level)' },
  { value: 'REORDER', label: 'Reorder' },
  { value: 'MANUAL', label: 'Manual' },
];

/** Create a purchase order (DRAFT) with one or more part lines. No vendor — by design. */
export function PoCreateModal({
  open,
  onClose,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: (po: PurchaseOrder) => void;
}) {
  const [type, setType] = useState<PoType>('MSL');
  const [locationId, setLocationId] = useState<string | null>(null);
  const [locationOpt, setLocationOpt] = useState<EntityOption | null>(null);
  const [paymentTerm, setPaymentTerm] = useState('');
  const [lines, setLines] = useState<LineDraft[]>([emptyLine()]);

  useEffect(() => {
    if (!open) return;
    setType('MSL');
    setLocationId(null);
    setLocationOpt(null);
    setPaymentTerm('');
    setLines([emptyLine()]);
  }, [open]);

  const setLine = (i: number, patch: Partial<LineDraft>) =>
    setLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  const addLine = () => setLines((prev) => [...prev, emptyLine()]);
  const removeLine = (i: number) => setLines((prev) => (prev.length === 1 ? prev : prev.filter((_, idx) => idx !== i)));

  const create = useMutation(
    () => {
      if (!locationId) throw fieldRequired('locationId');
      const cleanLines = lines
        .filter((l) => l.partId)
        .map((l) => ({ sparePartId: l.partId as string, quantity: Number(l.quantity) || 1, note: l.note || undefined }));
      if (cleanLines.length === 0) throw fieldRequired('lines');
      return purchaseOrdersService.create({
        type,
        locationId,
        paymentTerm: paymentTerm || undefined,
        lines: cleanLines,
      });
    },
    {
      successMessage: 'Purchase order created',
      onSuccess: (po) => {
        onSaved(po);
        onClose();
      },
    },
  );

  const fe = (name: string) => create.error?.fieldErrors?.[name];

  return (
    <FormModal
      open={open}
      onClose={onClose}
      title="New purchase order"
      description="Raise a replenishment order. Receiving it later brings the stock into inventory."
      onSubmit={(e) => {
        e.preventDefault();
        void create.run();
      }}
      submitLabel="Create order"
      submitting={create.loading}
      error={create.error}
      size="lg"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Select
          label="Order type"
          options={TYPE_OPTIONS}
          value={type}
          onChange={(e) => setType(e.target.value as PoType)}
          error={fe('type')}
        />
        <Input
          label="Payment term (optional)"
          value={paymentTerm}
          onChange={(e) => setPaymentTerm(e.target.value)}
          placeholder="e.g. Net 30"
          error={fe('paymentTerm')}
        />
        <div className="sm:col-span-2">
          <EntitySelect
            label="Destination location"
            required
            placeholder="Search locations…"
            value={locationId}
            selected={locationOpt}
            onChange={(v, opt) => {
              setLocationId(v);
              setLocationOpt(opt);
            }}
            fetchOptions={inventoryLocationOptions}
            error={fe('locationId')}
          />
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-ink">Order lines</span>
          <Button type="button" variant="ghost" size="sm" leftIcon={Plus} onClick={addLine}>
            Add line
          </Button>
        </div>
        {fe('lines') && <p className="text-sm text-danger-ink">{fe('lines')}</p>}
        <div className="flex flex-col gap-4">
          {lines.map((line, i) => (
            <div key={i} className="rounded-md border border-border p-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_7rem_auto]">
                <EntitySelect
                  label={`Part ${i + 1}`}
                  placeholder="Search parts…"
                  value={line.partId}
                  selected={line.partOpt}
                  onChange={(v, opt) => setLine(i, { partId: v, partOpt: opt })}
                  fetchOptions={sparePartOptions}
                />
                <Input
                  label="Quantity"
                  type="number"
                  min={1}
                  value={line.quantity}
                  onChange={(e) => setLine(i, { quantity: e.target.value })}
                />
                <div className="flex items-end">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    leftIcon={Trash2}
                    onClick={() => removeLine(i)}
                    disabled={lines.length === 1}
                    aria-label={`Remove line ${i + 1}`}
                  >
                    Remove
                  </Button>
                </div>
              </div>
              <Input
                label="Note (optional)"
                value={line.note}
                onChange={(e) => setLine(i, { note: e.target.value })}
                containerClassName="mt-3"
              />
            </div>
          ))}
        </div>
      </div>
    </FormModal>
  );
}

function fieldRequired(field: string) {
  return new ApiError({
    code: 'VALIDATION_ERROR',
    message: 'Please complete the required fields.',
    status: 0,
    details: { [field]: field === 'lines' ? 'Add at least one part line.' : 'Required' },
  });
}
