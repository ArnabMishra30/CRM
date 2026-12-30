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
  technicianId?: string;
  technicianLabel?: string;
}

/**
 * Set / revise a technician's fixed monthly salary. A new revision closes the
 * prior one; history is preserved. The amount is entered by the administrator.
 */
export function SalaryFormModal({ open, onClose, onSaved, technicianId, technicianLabel }: Props) {
  const locked = Boolean(technicianId);
  const [techId, setTechId] = useState(technicianId ?? '');
  const [techOpt, setTechOpt] = useState<EntityOption | null>(technicianId ? { value: technicianId, label: technicianLabel ?? technicianId } : null);
  const [monthlyAmount, setMonthlyAmount] = useState('');
  const [effectiveFrom, setEffectiveFrom] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!open) return;
    setTechId(technicianId ?? '');
    setTechOpt(technicianId ? { value: technicianId, label: technicianLabel ?? technicianId } : null);
    setMonthlyAmount(''); setEffectiveFrom(''); setNote('');
  }, [open, technicianId, technicianLabel]);

  const save = useMutation(
    () => payrollService.setSalary({ technicianId: techId, monthlyAmount, effectiveFrom: effectiveFrom || undefined, note: note.trim() || undefined }),
    { successMessage: 'Salary saved', onSuccess: () => { onSaved(); onClose(); } },
  );
  const fieldError = (n: string) => save.error?.fieldErrors?.[n];

  return (
    <FormModal
      open={open}
      onClose={onClose}
      title="Set monthly salary"
      description="Takes effect from the chosen date. A later revision keeps the earlier one in history."
      submitLabel="Save salary"
      submitting={save.loading}
      error={save.error}
      onSubmit={(e) => { e.preventDefault(); void save.run(); }}
    >
      {!locked && (
        <EntitySelect
          label="Technician"
          placeholder="Select a technician"
          value={techId || null}
          selected={techOpt}
          onChange={(v, opt) => { setTechId(v ?? ''); setTechOpt(opt); }}
          fetchOptions={technicianOptions}
          error={fieldError('technicianId')}
        />
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input label="Monthly salary (₹)" required type="number" min={0} step="0.01" value={monthlyAmount} onChange={(e) => setMonthlyAmount(e.target.value)} error={fieldError('monthlyAmount')} />
        <Input label="Effective from" type="date" value={effectiveFrom} onChange={(e) => setEffectiveFrom(e.target.value)} hint="Defaults to today" error={fieldError('effectiveFrom')} />
      </div>
      <Textarea label="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} rows={2} />
    </FormModal>
  );
}
