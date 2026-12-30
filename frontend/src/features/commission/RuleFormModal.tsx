'use client';

import { useEffect, useState } from 'react';
import { FormModal } from '@/components/forms/FormModal';
import { Input, Select } from '@/components/ui';
import { EntitySelect, type EntityOption } from '@/components/forms/EntitySelect';
import { useMutation } from '@/hooks/useMutation';
import { commissionService, type CommissionRule, type RuleInput, type CommissionBasis, type EarningRuleType } from '@/services/commission.service';
import { technicianOptions, sellableProductOptions, amcPlanOptions } from '@/features/shared/pickers';

interface Props {
  open: boolean;
  onClose: () => void;
  rule?: CommissionRule | null;
  onSaved: () => void;
}

const RULE_TYPE_OPTIONS = [
  { value: 'SALE', label: 'Sale — product / spare-part sold' },
  { value: 'SERVICE', label: 'Service — verified job service charge' },
  { value: 'AMC', label: 'AMC — contract on confirmed payment' },
  { value: 'FEEDBACK', label: 'Feedback — qualifying customer rating' },
];

const BASIS_OPTIONS = [
  { value: 'FIXED_PER_ITEM', label: 'Fixed amount' },
  { value: 'PERCENT_OF_SELLING', label: 'Percent of selling (gross) value' },
  { value: 'PERCENT_OF_NET', label: 'Percent of net (after discount / tax)' },
];

const ITEM_KIND_OPTIONS = [
  { value: '', label: 'Any item' },
  { value: 'PRODUCT', label: 'Products only' },
  { value: 'SPARE_PART', label: 'Spare parts only' },
];

const RENEWAL_OPTIONS = [
  { value: '', label: 'New or renewal (any)' },
  { value: 'false', label: 'New contracts only' },
  { value: 'true', label: 'Renewals only' },
];

const EMPTY = {
  name: '',
  ruleType: 'SALE' as EarningRuleType,
  basis: 'PERCENT_OF_NET' as CommissionBasis,
  rate: '',
  minAmount: '',
  maxAmount: '',
  itemKind: '',
  technicianId: '',
  productModelId: '',
  amcPlanId: '',
  isRenewal: '',
  minRating: '',
};

/**
 * Create or edit a commission / earning rule. Rules belong to a family (Sale,
 * Service, AMC, Feedback); each family shows only the dimensions it can act on.
 * A rule is created INACTIVE and activated separately (activation refuses an
 * overlapping rule with identical dimensions in the same family). Rates/amounts
 * are entered by the administrator — the app never assumes a value.
 */
export function RuleFormModal({ open, onClose, rule, onSaved }: Props) {
  const editing = Boolean(rule);
  const [form, setForm] = useState({ ...EMPTY });
  const [techOpt, setTechOpt] = useState<EntityOption | null>(null);
  const [prodOpt, setProdOpt] = useState<EntityOption | null>(null);
  const [planOpt, setPlanOpt] = useState<EntityOption | null>(null);

  useEffect(() => {
    if (!open) return;
    if (rule) {
      setForm({
        name: rule.name,
        ruleType: rule.ruleType ?? 'SALE',
        basis: rule.basis,
        rate: String(rule.rate ?? ''),
        minAmount: rule.minAmount != null ? String(rule.minAmount) : '',
        maxAmount: rule.maxAmount != null ? String(rule.maxAmount) : '',
        itemKind: rule.itemKind ?? '',
        technicianId: rule.technicianId ?? '',
        productModelId: rule.productModelId ?? '',
        amcPlanId: rule.amcPlanId ?? '',
        isRenewal: rule.isRenewal == null ? '' : String(rule.isRenewal),
        minRating: rule.minRating != null ? String(rule.minRating) : '',
      });
    } else {
      setForm({ ...EMPTY });
      setTechOpt(null);
      setProdOpt(null);
      setPlanOpt(null);
    }
  }, [open, rule]);

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  const isPercent = form.basis !== 'FIXED_PER_ITEM';
  const t = form.ruleType;

  const save = useMutation(
    () => {
      const payload: RuleInput = {
        ruleType: form.ruleType,
        basis: form.basis,
        rate: form.rate === '' ? undefined : form.rate,
        minAmount: form.minAmount === '' ? undefined : form.minAmount,
        maxAmount: form.maxAmount === '' ? undefined : form.maxAmount,
        technicianId: form.technicianId || undefined,
        // Family-specific dimensions (only send what applies).
        itemKind: t === 'SALE' ? ((form.itemKind || undefined) as RuleInput['itemKind']) : undefined,
        productModelId: t === 'SALE' ? form.productModelId || undefined : undefined,
        amcPlanId: t === 'AMC' ? form.amcPlanId || undefined : undefined,
        isRenewal: t === 'AMC' && form.isRenewal !== '' ? form.isRenewal === 'true' : undefined,
        minRating: t === 'FEEDBACK' && form.minRating !== '' ? Number(form.minRating) : undefined,
      };
      if (editing) return commissionService.updateRule(rule!.id, payload);
      return commissionService.createRule({ ...payload, name: form.name.trim() });
    },
    {
      successMessage: editing ? 'Rule updated' : 'Rule created (inactive — activate it to apply)',
      onSuccess: () => {
        onSaved();
        onClose();
      },
    },
  );

  const fieldError = (name: string) => save.error?.fieldErrors?.[name];

  return (
    <FormModal
      open={open}
      onClose={onClose}
      title={editing ? `Edit ${rule?.name ?? 'rule'}` : 'New earning rule'}
      description="New rules start inactive. Activate one to apply it; activation blocks an ambiguous overlap within the same family."
      size="lg"
      submitLabel={editing ? 'Save changes' : 'Create rule'}
      submitting={save.loading}
      error={save.error}
      onSubmit={(e) => {
        e.preventDefault();
        void save.run();
      }}
    >
      {!editing && (
        <Input
          label="Rule name"
          required
          value={form.name}
          onChange={(e) => set('name', e.target.value)}
          placeholder="e.g. Chimney product commission 2026"
          error={fieldError('name')}
        />
      )}

      <Select
        label="Earning type"
        options={RULE_TYPE_OPTIONS}
        value={form.ruleType}
        onChange={(e) => set('ruleType', e.target.value as EarningRuleType)}
        hint="Which event earns commission. Each type matches different things."
        error={fieldError('ruleType')}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Select
          label="Basis"
          options={BASIS_OPTIONS}
          value={form.basis}
          onChange={(e) => set('basis', e.target.value as CommissionBasis)}
          error={fieldError('basis')}
        />
        <Input
          label={isPercent ? 'Rate (%)' : 'Fixed amount (₹)'}
          required
          type="number"
          min={0}
          step="0.01"
          value={form.rate}
          onChange={(e) => set('rate', e.target.value)}
          error={fieldError('rate')}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          label="Minimum amount (₹, optional)"
          type="number"
          min={0}
          step="0.01"
          value={form.minAmount}
          onChange={(e) => set('minAmount', e.target.value)}
          error={fieldError('minAmount')}
        />
        <Input
          label="Maximum amount (₹, optional)"
          type="number"
          min={0}
          step="0.01"
          value={form.maxAmount}
          onChange={(e) => set('maxAmount', e.target.value)}
          error={fieldError('maxAmount')}
        />
      </div>

      {t === 'SALE' && (
        <>
          <Select
            label="Applies to item kind"
            options={ITEM_KIND_OPTIONS}
            value={form.itemKind}
            onChange={(e) => set('itemKind', e.target.value)}
            hint="Leave as “Any” for a wildcard. More-specific rules win; an ambiguous overlap is refused."
          />
          <EntitySelect
            label="Specific product (optional)"
            placeholder="Any product"
            value={form.productModelId || null}
            selected={prodOpt}
            onChange={(v, opt) => { set('productModelId', v ?? ''); setProdOpt(opt); }}
            fetchOptions={sellableProductOptions}
          />
        </>
      )}

      {t === 'AMC' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <EntitySelect
            label="Specific AMC plan (optional)"
            placeholder="Any plan"
            value={form.amcPlanId || null}
            selected={planOpt}
            onChange={(v, opt) => { set('amcPlanId', v ?? ''); setPlanOpt(opt); }}
            fetchOptions={amcPlanOptions}
          />
          <Select
            label="New vs renewal"
            options={RENEWAL_OPTIONS}
            value={form.isRenewal}
            onChange={(e) => set('isRenewal', e.target.value)}
          />
        </div>
      )}

      {t === 'FEEDBACK' && (
        <Input
          label="Minimum customer rating (1–5)"
          required
          type="number"
          min={1}
          max={5}
          step="1"
          value={form.minRating}
          onChange={(e) => set('minRating', e.target.value)}
          hint="The technician earns only when the submitted rating is at least this."
          error={fieldError('minRating')}
        />
      )}

      <EntitySelect
        label="Specific technician (optional)"
        placeholder="Any technician"
        value={form.technicianId || null}
        selected={techOpt}
        onChange={(v, opt) => { set('technicianId', v ?? ''); setTechOpt(opt); }}
        fetchOptions={technicianOptions}
      />
    </FormModal>
  );
}
