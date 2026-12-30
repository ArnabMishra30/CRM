'use client';

import { useEffect, useState } from 'react';
import { FormModal } from '@/components/forms/FormModal';
import { Input, Select } from '@/components/ui';
import { EntitySelect, type EntityOption } from '@/components/forms/EntitySelect';
import { useMutation } from '@/hooks/useMutation';
import { payrollService } from '@/services/payroll.service';
import type { CommissionBasis } from '@/services/commission.service';
import { technicianOptions } from '@/features/shared/pickers';

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

const BASIS_OPTIONS = [
  { value: 'FIXED_PER_ITEM', label: 'Fixed reward on achievement' },
  { value: 'PERCENT_OF_SELLING', label: 'Percent of qualifying total' },
  { value: 'PERCENT_OF_NET', label: 'Percent of qualifying total (net)' },
];

/**
 * Configure a monthly sales-incentive target. When a technician's qualifying
 * earnings in a month reach the target, running the incentive for that month
 * generates the reward. Targets/rates are entered by the administrator.
 */
export function IncentiveTargetFormModal({ open, onClose, onSaved }: Props) {
  const [name, setName] = useState('');
  const [techId, setTechId] = useState('');
  const [techOpt, setTechOpt] = useState<EntityOption | null>(null);
  const [targetAmount, setTargetAmount] = useState('');
  const [basis, setBasis] = useState<CommissionBasis>('FIXED_PER_ITEM');
  const [rate, setRate] = useState('');
  const [effectiveFrom, setEffectiveFrom] = useState('');

  useEffect(() => {
    if (!open) return;
    setName(''); setTechId(''); setTechOpt(null); setTargetAmount(''); setBasis('FIXED_PER_ITEM'); setRate(''); setEffectiveFrom('');
  }, [open]);

  const isPercent = basis !== 'FIXED_PER_ITEM';

  const save = useMutation(
    () => payrollService.createTarget({ name: name.trim(), technicianId: techId || undefined, targetAmount, basis, rate, effectiveFrom: effectiveFrom || undefined }),
    { successMessage: 'Target created (inactive — activate it to use)', onSuccess: () => { onSaved(); onClose(); } },
  );
  const fieldError = (n: string) => save.error?.fieldErrors?.[n];

  return (
    <FormModal
      open={open}
      onClose={onClose}
      title="New incentive target"
      description="Rewards a technician when their qualifying earnings in a month reach the target. Created inactive; activate to use."
      size="lg"
      submitLabel="Create target"
      submitting={save.loading}
      error={save.error}
      onSubmit={(e) => { e.preventDefault(); void save.run(); }}
    >
      <Input label="Target name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. June product push" error={fieldError('name')} />
      <EntitySelect
        label="Technician (optional — leave blank for all)"
        placeholder="All technicians"
        value={techId || null}
        selected={techOpt}
        onChange={(v, opt) => { setTechId(v ?? ''); setTechOpt(opt); }}
        fetchOptions={technicianOptions}
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Input label="Target amount (₹)" required type="number" min={0} step="0.01" value={targetAmount} onChange={(e) => setTargetAmount(e.target.value)} error={fieldError('targetAmount')} />
        <Select label="Reward basis" options={BASIS_OPTIONS} value={basis} onChange={(e) => setBasis(e.target.value as CommissionBasis)} error={fieldError('basis')} />
        <Input label={isPercent ? 'Reward rate (%)' : 'Reward (₹)'} required type="number" min={0} step="0.01" value={rate} onChange={(e) => setRate(e.target.value)} error={fieldError('rate')} />
      </div>
      <Input label="Effective from" type="date" value={effectiveFrom} onChange={(e) => setEffectiveFrom(e.target.value)} hint="Defaults to today" error={fieldError('effectiveFrom')} />
    </FormModal>
  );
}
