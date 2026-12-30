'use client';

import { useEffect, useState } from 'react';
import { FormModal } from '@/components/forms/FormModal';
import { Input, Select, Textarea } from '@/components/ui';
import { EntitySelect, type EntityOption } from '@/components/forms/EntitySelect';
import { useMutation } from '@/hooks/useMutation';
import { payrollService } from '@/services/payroll.service';
import { technicianOptions } from '@/features/shared/pickers';

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

const CATEGORY_OPTIONS = [
  { value: 'OTHER', label: 'Other deduction' },
  { value: 'FINE', label: 'Fine / penalty' },
  { value: 'DAMAGE_RECOVERY', label: 'Damage recovery' },
  { value: 'ADVANCE_RECOVERY', label: 'Manual advance recovery' },
];

/**
 * Record a one-off deduction against a technician's payroll. It is applied in
 * the next unprocessed period (or the one you target). Amount set by the admin.
 */
export function DeductionFormModal({ open, onClose, onSaved }: Props) {
  const [techId, setTechId] = useState('');
  const [techOpt, setTechOpt] = useState<EntityOption | null>(null);
  const [category, setCategory] = useState('OTHER');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (!open) return;
    setTechId(''); setTechOpt(null); setCategory('OTHER'); setAmount(''); setReason('');
  }, [open]);

  const save = useMutation(
    () => payrollService.createDeduction({ technicianId: techId, category, amount, reason: reason.trim() || undefined }),
    { successMessage: 'Deduction recorded', onSuccess: () => { onSaved(); onClose(); } },
  );
  const fieldError = (n: string) => save.error?.fieldErrors?.[n];

  return (
    <FormModal
      open={open}
      onClose={onClose}
      title="Record a deduction"
      description="Applied to the technician's next payroll statement."
      submitLabel="Record deduction"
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
        <Select label="Type" options={CATEGORY_OPTIONS} value={category} onChange={(e) => setCategory(e.target.value)} error={fieldError('category')} />
        <Input label="Amount (₹)" required type="number" min={0} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} error={fieldError('amount')} />
      </div>
      <Textarea label="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)} rows={2} />
    </FormModal>
  );
}
