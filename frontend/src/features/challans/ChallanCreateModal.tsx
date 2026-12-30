'use client';

import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { FormModal } from '@/components/forms/FormModal';
import { EntitySelect, type EntityOption } from '@/components/forms/EntitySelect';
import { Input, Select, Button } from '@/components/ui';
import { useMutation } from '@/hooks/useMutation';
import { ApiError } from '@/lib/api-error';
import { challansService, type Challan, type ChallanType, type ChallanMode } from '@/services/challans.service';
import { inventoryLocationOptions, sparePartOptions } from '@/features/shared/pickers';

const TYPE_OPTIONS = [
  { value: 'ISSUE', label: 'Issue (to technician / dealer)' },
  { value: 'TRANSFER', label: 'Transfer (between stores)' },
  { value: 'DEFECTIVE_OUT', label: 'Defective out (scrap / return to vendor)' },
  { value: 'RETURN', label: 'Return' },
];
const MODE_OPTIONS = [
  { value: 'RGP', label: 'RGP — returnable gate pass' },
  { value: 'NRGP', label: 'NRGP — non-returnable gate pass' },
  { value: 'NONE', label: 'None' },
];
const CONDITION_OPTIONS = [
  { value: 'FRESH', label: 'Fresh' },
  { value: 'FAULTY', label: 'Faulty' },
];

interface LineDraft {
  partId: string | null;
  partOpt: EntityOption | null;
  quantity: string;
  condition: string;
  note: string;
}

const emptyLine = (): LineDraft => ({ partId: null, partOpt: null, quantity: '1', condition: 'FRESH', note: '' });

export function ChallanCreateModal({
  open,
  onClose,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: (challan: Challan) => void;
}) {
  const [type, setType] = useState<ChallanType>('ISSUE');
  const [mode, setMode] = useState<ChallanMode>('RGP');
  const [fromId, setFromId] = useState<string | null>(null);
  const [fromOpt, setFromOpt] = useState<EntityOption | null>(null);
  const [toId, setToId] = useState<string | null>(null);
  const [toOpt, setToOpt] = useState<EntityOption | null>(null);
  const [courierName, setCourierName] = useState('');
  const [lrNo, setLrNo] = useState('');
  const [transporter, setTransporter] = useState('');
  const [lines, setLines] = useState<LineDraft[]>([emptyLine()]);

  useEffect(() => {
    if (!open) return;
    setType('ISSUE');
    setMode('RGP');
    setFromId(null);
    setFromOpt(null);
    setToId(null);
    setToOpt(null);
    setCourierName('');
    setLrNo('');
    setTransporter('');
    setLines([emptyLine()]);
  }, [open]);

  const updateLine = (i: number, patch: Partial<LineDraft>) =>
    setLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  const addLine = () => setLines((prev) => [...prev, emptyLine()]);
  const removeLine = (i: number) => setLines((prev) => (prev.length === 1 ? prev : prev.filter((_, idx) => idx !== i)));

  const create = useMutation(
    () => {
      if (!fromId) throw fieldRequired('fromLocationId');
      if (!toId) throw fieldRequired('toLocationId');
      const cleaned = lines.filter((l) => l.partId);
      if (cleaned.length === 0) throw fieldRequired('lines');
      return challansService.create({
        type,
        mode,
        fromLocationId: fromId,
        toLocationId: toId,
        courierName: courierName || undefined,
        lrNo: lrNo || undefined,
        transporter: transporter || undefined,
        lines: cleaned.map((l) => ({
          sparePartId: l.partId as string,
          quantity: Number(l.quantity) || 1,
          condition: l.condition as 'FRESH' | 'FAULTY',
          note: l.note || undefined,
        })),
      });
    },
    {
      successMessage: 'Gate pass created',
      onSuccess: (ch) => {
        onSaved(ch);
        onClose();
      },
    },
  );

  const fe = (name: string) => create.error?.fieldErrors?.[name];

  return (
    <FormModal
      open={open}
      onClose={onClose}
      title="New gate pass"
      description="Issue, transfer or return stock under a returnable (RGP) or non-returnable (NRGP) gate pass."
      onSubmit={(e) => {
        e.preventDefault();
        void create.run();
      }}
      submitLabel="Create gate pass"
      submitting={create.loading}
      error={create.error}
      size="lg"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Select label="Type" options={TYPE_OPTIONS} value={type} onChange={(e) => setType(e.target.value as ChallanType)} error={fe('type')} />
        <Select label="Mode" options={MODE_OPTIONS} value={mode} onChange={(e) => setMode(e.target.value as ChallanMode)} error={fe('mode')} />
        <EntitySelect
          label="From location"
          required
          placeholder="Search locations…"
          value={fromId}
          selected={fromOpt}
          onChange={(v, opt) => {
            setFromId(v);
            setFromOpt(opt);
          }}
          fetchOptions={inventoryLocationOptions}
          error={fe('fromLocationId')}
        />
        <EntitySelect
          label="To location"
          required
          placeholder="Search locations…"
          value={toId}
          selected={toOpt}
          onChange={(v, opt) => {
            setToId(v);
            setToOpt(opt);
          }}
          fetchOptions={inventoryLocationOptions}
          error={fe('toLocationId')}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Input label="Courier (optional)" value={courierName} onChange={(e) => setCourierName(e.target.value)} />
        <Input label="LR number (optional)" value={lrNo} onChange={(e) => setLrNo(e.target.value)} />
        <Input label="Transporter (optional)" value={transporter} onChange={(e) => setTransporter(e.target.value)} />
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-ink">Lines</span>
          <Button type="button" size="sm" variant="ghost" leftIcon={Plus} onClick={addLine}>
            Add line
          </Button>
        </div>
        {fe('lines') && <p className="text-sm text-danger-ink">{fe('lines')}</p>}
        {lines.map((line, i) => (
          <div key={i} className="grid grid-cols-1 gap-3 rounded-md border border-border p-3 sm:grid-cols-12">
            <div className="sm:col-span-5">
              <EntitySelect
                label={i === 0 ? 'Part' : undefined}
                placeholder="Search parts…"
                value={line.partId}
                selected={line.partOpt}
                onChange={(v, opt) => updateLine(i, { partId: v, partOpt: opt })}
                fetchOptions={sparePartOptions}
              />
            </div>
            <div className="sm:col-span-2">
              <Input
                label={i === 0 ? 'Qty' : undefined}
                type="number"
                min={1}
                value={line.quantity}
                onChange={(e) => updateLine(i, { quantity: e.target.value })}
              />
            </div>
            <div className="sm:col-span-3">
              <Select
                label={i === 0 ? 'Condition' : undefined}
                options={CONDITION_OPTIONS}
                value={line.condition}
                onChange={(e) => updateLine(i, { condition: e.target.value })}
              />
            </div>
            <div className="flex items-end sm:col-span-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                leftIcon={Trash2}
                onClick={() => removeLine(i)}
                disabled={lines.length === 1}
              >
                Remove
              </Button>
            </div>
          </div>
        ))}
      </div>
    </FormModal>
  );
}

function fieldRequired(field: string) {
  return new ApiError({
    code: 'VALIDATION_ERROR',
    message: 'Please complete the required fields.',
    status: 0,
    details: { [field]: 'Required' },
  });
}
