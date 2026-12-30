'use client';

import { useEffect, useState } from 'react';
import { FormModal } from '@/components/forms/FormModal';
import { Input, Select, Textarea } from '@/components/ui';
import { EntitySelect, type EntityOption } from '@/components/forms/EntitySelect';
import { useMutation } from '@/hooks/useMutation';
import { commissionService, type ManualEarningCategory } from '@/services/commission.service';
import { technicianOptions } from '@/features/shared/pickers';

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

const CATEGORY_OPTIONS = [
  { value: 'PERFORMANCE_BONUS', label: 'Performance bonus' },
  { value: 'SPECIAL_BONUS', label: 'Special bonus' },
  { value: 'OTHER_EARNINGS', label: 'Other earnings' },
];

/**
 * Record a manual bonus / other earning for a technician. It enters the earnings
 * ledger as PENDING and flows through the same approve → pay lifecycle, so it is
 * consolidated into the monthly payroll once approved. The amount is entered by
 * the administrator; nothing is assumed.
 */
export function ManualEarningModal({ open, onClose, onSaved }: Props) {
  const [technicianId, setTechnicianId] = useState('');
  const [techOpt, setTechOpt] = useState<EntityOption | null>(null);
  const [category, setCategory] = useState<ManualEarningCategory>('PERFORMANCE_BONUS');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (!open) return;
    setTechnicianId(''); setTechOpt(null); setCategory('PERFORMANCE_BONUS'); setAmount(''); setReason('');
  }, [open]);

  const save = useMutation(
    () => commissionService.createEarning({ technicianId, category, amount, reason: reason.trim() || undefined }),
    {
      successMessage: 'Bonus recorded (pending approval)',
      onSuccess: () => { onSaved(); onClose(); },
    },
  );

  const fieldError = (name: string) => save.error?.fieldErrors?.[name];

  return (
    <FormModal
      open={open}
      onClose={onClose}
      title="Record a bonus"
      description="Adds a one-off earning for a technician. It becomes payable once you approve it, and is included in that month's payroll."
      submitLabel="Record bonus"
      submitting={save.loading}
      error={save.error}
      onSubmit={(e) => { e.preventDefault(); void save.run(); }}
    >
      <EntitySelect
        label="Technician"
        placeholder="Select a technician"
        value={technicianId || null}
        selected={techOpt}
        onChange={(v, opt) => { setTechnicianId(v ?? ''); setTechOpt(opt); }}
        fetchOptions={technicianOptions}
        error={fieldError('technicianId')}
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Select
          label="Type"
          options={CATEGORY_OPTIONS}
          value={category}
          onChange={(e) => setCategory(e.target.value as ManualEarningCategory)}
          error={fieldError('category')}
        />
        <Input
          label="Amount (₹)"
          required
          type="number"
          min={0}
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          error={fieldError('amount')}
        />
      </div>
      <Textarea
        label="Reason (optional)"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="e.g. Topped the month's customer-satisfaction scores"
        rows={2}
      />
    </FormModal>
  );
}
