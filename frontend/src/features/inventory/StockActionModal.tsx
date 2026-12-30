'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { FormModal } from '@/components/forms/FormModal';
import { EntitySelect, type EntityOption } from '@/components/forms/EntitySelect';
import { Input, Select, Textarea, ConfirmationDialog } from '@/components/ui';
import { useMutation } from '@/hooks/useMutation';
import { inventoryService } from '@/services/inventory.service';
import { sparePartOptions, inventoryLocationOptions, engineerLocationOptions } from '@/features/shared/pickers';

export type StockActionKind =
  | 'inward'
  | 'transfer'
  | 'adjust'
  | 'issue'
  | 'return'
  | 'defective'
  | 'change-condition';

/** Stock condition vocabulary matches the backend enum exactly (FRESH / FAULTY). */
const CONDITIONS = [
  { value: 'FRESH', label: 'Fresh' },
  { value: 'FAULTY', label: 'Faulty' },
];
const MODES = [
  { value: 'NONE', label: 'None' },
  { value: 'RGP', label: 'RGP (returnable)' },
  { value: 'NRGP', label: 'NRGP (non-returnable)' },
];

const META: Record<StockActionKind, { title: string; description: string; verb: string; destructive?: boolean }> = {
  inward: { title: 'Record stock inward', description: 'Receive fresh or faulty stock into a location.', verb: 'receive' },
  transfer: { title: 'Transfer stock', description: 'Move stock between two locations.', verb: 'transfer' },
  adjust: { title: 'Adjust stock', description: 'Correct a balance with an audited adjustment.', verb: 'adjust', destructive: true },
  issue: { title: 'Issue stock to technician', description: 'Issue parts from a store to a technician van.', verb: 'issue' },
  return: { title: 'Return stock from technician', description: 'Return parts from a technician van to a store.', verb: 'return' },
  defective: { title: 'Receive defective stock', description: 'Book faulty stock into a location.', verb: 'receive' },
  'change-condition': { title: 'Change stock condition', description: 'Reclassify stock between Fresh and Faulty (audited).', verb: 'change', destructive: true },
};

/**
 * Every stock-changing action, with a two-step confirm (form → confirmation).
 * The browser never computes or mutates authoritative balances; the backend
 * applies the movement atomically and the caller re-fetches afterwards. Field
 * names and the FRESH/FAULTY vocabulary match the backend validators exactly.
 */
export function StockActionModal({
  kind,
  open,
  onClose,
  onDone,
}: {
  kind: StockActionKind | null;
  open: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  const [step, setStep] = useState<'form' | 'confirm'>('form');
  const [partId, setPartId] = useState<string | null>(null);
  const [partOpt, setPartOpt] = useState<EntityOption | null>(null);
  const [loc, setLoc] = useState<string | null>(null);
  const [locOpt, setLocOpt] = useState<EntityOption | null>(null);
  const [fromLoc, setFromLoc] = useState<string | null>(null);
  const [fromLocOpt, setFromLocOpt] = useState<EntityOption | null>(null);
  const [toLoc, setToLoc] = useState<string | null>(null);
  const [toLocOpt, setToLocOpt] = useState<EntityOption | null>(null);
  const [qty, setQty] = useState('1');
  const [condition, setCondition] = useState('FRESH');
  const [fromCondition, setFromCondition] = useState('FAULTY');
  const [toCondition, setToCondition] = useState('FRESH');
  const [direction, setDirection] = useState('INCREASE');
  const [mode, setMode] = useState('NONE');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!open) return;
    setStep('form');
    setPartId(null); setPartOpt(null);
    setLoc(null); setLocOpt(null);
    setFromLoc(null); setFromLocOpt(null);
    setToLoc(null); setToLocOpt(null);
    setQty('1');
    setCondition('FRESH');
    setFromCondition('FAULTY');
    setToCondition('FRESH');
    setDirection('INCREASE');
    setMode('NONE');
    setNote('');
  }, [open, kind]);

  const mutation = useMutation(
    () => {
      const quantity = Number(qty) || 0;
      const n = note || undefined;
      switch (kind) {
        case 'inward':
          return inventoryService.inward({ toLocationId: loc, sparePartId: partId, quantity, condition, note: n });
        case 'transfer':
          return inventoryService.transfer({ fromLocationId: fromLoc, toLocationId: toLoc, sparePartId: partId, quantity, condition, note: n });
        case 'adjust':
          return inventoryService.adjust({ locationId: loc, sparePartId: partId, quantity, direction, condition, note: n });
        case 'issue':
          return inventoryService.issueToTechnician({ fromLocationId: fromLoc, toLocationId: toLoc, sparePartId: partId, quantity, condition, mode, note: n });
        case 'return':
          return inventoryService.returnFromTechnician({ fromLocationId: fromLoc, toLocationId: toLoc, sparePartId: partId, quantity, condition, note: n });
        case 'defective':
          return inventoryService.defectiveReceive({ toLocationId: loc, fromLocationId: fromLoc || undefined, sparePartId: partId, quantity, note: n });
        case 'change-condition':
          return inventoryService.changeCondition({ locationId: loc, sparePartId: partId, quantity, fromCondition, toCondition, note: n });
        default:
          return Promise.reject(new Error('Unknown action'));
      }
    },
    {
      successMessage: 'Stock updated',
      onSuccess: () => { onClose(); onDone(); },
      onError: () => { setStep('form'); return false; },
    },
  );

  if (!kind) return null;
  const meta = META[kind];
  const fe = (f: string) => mutation.error?.fieldErrors?.[f];

  // Which location fields this action uses.
  const usesSingleLoc = kind === 'inward' || kind === 'adjust' || kind === 'defective' || kind === 'change-condition';
  const usesFromTo = kind === 'transfer' || kind === 'issue' || kind === 'return';
  const singleLocLabel = kind === 'inward' || kind === 'defective' ? 'Into location' : 'Location';

  const valid =
    Boolean(partId) &&
    Number(qty) > 0 &&
    (usesFromTo ? Boolean(fromLoc && toLoc) : usesSingleLoc ? Boolean(loc) : false) &&
    (kind === 'change-condition' ? fromCondition !== toCondition : true);

  // Pickers: issue → van as destination; return → van as source.
  const toFetch = kind === 'issue' ? engineerLocationOptions : inventoryLocationOptions;
  const fromFetch = kind === 'return' ? engineerLocationOptions : inventoryLocationOptions;

  return (
    <>
      <FormModal
        open={open && step === 'form'}
        onClose={onClose}
        title={meta.title}
        description={meta.description}
        onSubmit={(e) => { e.preventDefault(); if (valid) setStep('confirm'); }}
        submitLabel="Review"
        submitting={false}
        error={mutation.error}
      >
        <EntitySelect
          label="Spare part"
          required
          placeholder="Search parts…"
          value={partId}
          selected={partOpt}
          onChange={(v, opt) => { setPartId(v); setPartOpt(opt); }}
          fetchOptions={sparePartOptions}
          error={fe('sparePartId')}
        />

        {usesSingleLoc && (
          <EntitySelect
            label={singleLocLabel}
            required
            placeholder="Search locations…"
            value={loc}
            selected={locOpt}
            onChange={(v, opt) => { setLoc(v); setLocOpt(opt); }}
            fetchOptions={inventoryLocationOptions}
            error={fe('locationId') ?? fe('toLocationId')}
          />
        )}

        {usesFromTo && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <EntitySelect
              label="From location"
              required
              placeholder="Search…"
              value={fromLoc}
              selected={fromLocOpt}
              onChange={(v, opt) => { setFromLoc(v); setFromLocOpt(opt); }}
              fetchOptions={fromFetch}
              error={fe('fromLocationId')}
            />
            <EntitySelect
              label={kind === 'issue' ? 'To technician van' : 'To location'}
              required
              placeholder="Search…"
              value={toLoc}
              selected={toLocOpt}
              onChange={(v, opt) => { setToLoc(v); setToLocOpt(opt); }}
              fetchOptions={toFetch}
              error={fe('toLocationId')}
            />
          </div>
        )}

        {kind === 'defective' && (
          <EntitySelect
            label="From location (optional)"
            placeholder="Search…"
            value={fromLoc}
            selected={fromLocOpt}
            onChange={(v, opt) => { setFromLoc(v); setFromLocOpt(opt); }}
            fetchOptions={inventoryLocationOptions}
            error={fe('fromLocationId')}
          />
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input label="Quantity" type="number" min={1} value={qty} onChange={(e) => setQty(e.target.value)} error={fe('quantity')} />
          {kind === 'adjust' && (
            <Select label="Direction" options={[{ value: 'INCREASE', label: 'Increase' }, { value: 'DECREASE', label: 'Decrease' }]} value={direction} onChange={(e) => setDirection(e.target.value)} error={fe('direction')} />
          )}
          {kind === 'issue' && (
            <Select label="Gate-pass mode" options={MODES} value={mode} onChange={(e) => setMode(e.target.value)} error={fe('mode')} />
          )}
          {(kind === 'inward' || kind === 'transfer' || kind === 'issue' || kind === 'return' || kind === 'adjust') && (
            <Select label="Condition" options={CONDITIONS} value={condition} onChange={(e) => setCondition(e.target.value)} error={fe('condition')} />
          )}
        </div>

        {kind === 'change-condition' && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select label="From condition" options={CONDITIONS} value={fromCondition} onChange={(e) => setFromCondition(e.target.value)} error={fe('fromCondition')} />
            <Select label="To condition" options={CONDITIONS} value={toCondition} onChange={(e) => setToCondition(e.target.value)} error={fe('toCondition')} />
          </div>
        )}

        <Textarea label="Note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Reason / reference" error={fe('note')} />
        {kind === 'change-condition' && fromCondition === toCondition && (
          <p className="text-xs text-danger-ink">From and To condition must differ.</p>
        )}
        <p className="flex items-center gap-1.5 text-xs text-ink-subtle">
          <AlertTriangle className="h-3.5 w-3.5" aria-hidden />
          This changes authoritative stock on the server. You will confirm on the next step.
        </p>
      </FormModal>

      <ConfirmationDialog
        open={open && step === 'confirm'}
        onClose={() => setStep('form')}
        onConfirm={async () => { await mutation.run(); }}
        title={`Confirm ${meta.verb}`}
        description={`${meta.title}: ${qty} unit(s) of ${partOpt?.label ?? 'the selected part'}. This updates stock on the server.`}
        confirmLabel={`Confirm ${meta.verb}`}
        destructive={meta.destructive}
      />
    </>
  );
}
