'use client';

import { useEffect, useState } from 'react';
import { FormModal } from '@/components/forms/FormModal';
import { Input, Textarea } from '@/components/ui';
import { EntitySelect, type EntityOption } from '@/components/forms/EntitySelect';
import { useMutation } from '@/hooks/useMutation';
import { payrollService } from '@/services/payroll.service';
import { technicianOptions } from '@/features/shared/pickers';

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

/**
 * Record a salary advance. If a per-month recovery is set, payroll raises a
 * recovery deduction automatically each month until the advance is cleared.
 */
export function AdvanceFormModal({ open, onClose, onSaved }: Props) {
  const [techId, setTechId] = useState('');
  const [techOpt, setTechOpt] = useState<EntityOption | null>(null);
  const [amount, setAmount] = useState('');
  const [perPeriodAmount, setPerPeriodAmount] = useState('');
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (!open) return;
    setTechId(''); setTechOpt(null); setAmount(''); setPerPeriodAmount(''); setReason('');
  }, [open]);

  const save = useMutation(
    () => payrollService.createAdvance({ technicianId: techId, amount, perPeriodAmount: perPeriodAmount || undefined, reason: reason.trim() || undefined }),
    { successMessage: 'Advance recorded', onSuccess: () => { onSaved(); onClose(); } },
  );
  const fieldError = (n: string) => save.error?.fieldErrors?.[n];

  return (
    <FormModal
      open={open}
      onClose={onClose}
      title="Record a salary advance"
      description="The advance is recovered from future payroll. Set a monthly recovery for automatic deduction, or leave it blank to deduct manually."
      submitLabel="Record advance"
      submitting={save.loading}
      error={save.error}
      onSubmit={(e) => { e.preventDefault(); void save.run(); }}
    >
      <EntitySelect
        label="Technician"
        placeholder="Select a technician"
        value={techId || null}
        selected={techOpt}
        onChange={(v, opt) => { setTechId(v ?? ''); setTechOpt(opt); }}
        fetchOptions={technicianOptions}
        error={fieldError('technicianId')}
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input label="Advance amount (₹)" required type="number" min={0} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} error={fieldError('amount')} />
        <Input label="Recover per month (₹, optional)" type="number" min={0} step="0.01" value={perPeriodAmount} onChange={(e) => setPerPeriodAmount(e.target.value)} hint="Auto-deducted each payroll" error={fieldError('perPeriodAmount')} />
      </div>
      <Textarea label="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)} rows={2} />
    </FormModal>
  );
}
