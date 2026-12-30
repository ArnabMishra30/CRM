'use client';

import { useState } from 'react';
import { FormModal } from '@/components/forms/FormModal';
import { EntitySelect, type EntityOption } from '@/components/forms/EntitySelect';
import { Input, Select, DatePicker } from '@/components/ui';
import { useMutation } from '@/hooks/useMutation';
import { useBranchOptions } from '@/features/shared/useBranchOptions';
import { customerOptions, amcPlanOptions } from '@/features/shared/pickers';
import { amcService, type AmcContract } from '@/services/amc.service';

export function AmcSellModal({
  open,
  onClose,
  onSold,
}: {
  open: boolean;
  onClose: () => void;
  onSold: (contract: AmcContract) => void;
}) {
  const { options: branchOptions, hasGlobalScope } = useBranchOptions();
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [customerOpt, setCustomerOpt] = useState<EntityOption | null>(null);
  const [planId, setPlanId] = useState<string | null>(null);
  const [planOpt, setPlanOpt] = useState<EntityOption | null>(null);
  const [branchId, setBranchId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [price, setPrice] = useState('');

  const reset = () => {
    setCustomerId(null);
    setCustomerOpt(null);
    setPlanId(null);
    setPlanOpt(null);
    setBranchId('');
    setStartDate('');
    setPrice('');
  };

  const sell = useMutation(
    () => {
      const body: Record<string, unknown> = { customerId, amcPlanId: planId };
      if (branchId.trim()) body.branchId = branchId.trim();
      if (startDate) body.startDate = startDate;
      if (price.trim()) body.price = price.trim();
      return amcService.sellContract(body);
    },
    {
      successMessage: 'AMC contract created',
      onSuccess: (c) => {
        reset();
        onClose();
        onSold(c);
      },
    },
  );

  const err = sell.error;
  const fe = (name: string) => err?.fieldErrors?.[name];

  return (
    <FormModal
      open={open}
      onClose={() => {
        reset();
        onClose();
      }}
      title="Sell AMC contract"
      description="Create a contract for a customer against an active plan."
      onSubmit={(e) => {
        e.preventDefault();
        if (customerId && planId) void sell.run();
      }}
      submitLabel="Create contract"
      submitting={sell.loading}
      error={err}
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
        error={fe('customerId')}
      />
      <EntitySelect
        label="AMC plan"
        required
        placeholder="Search plans…"
        value={planId}
        selected={planOpt}
        onChange={(v, opt) => {
          setPlanId(v);
          setPlanOpt(opt);
        }}
        fetchOptions={amcPlanOptions}
        error={fe('amcPlanId')}
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {branchOptions.length > 0 ? (
          <Select
            label="Branch"
            options={branchOptions}
            placeholder="Select branch"
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
            error={fe('branchId')}
            hint="From your branch scope."
          />
        ) : (
          <Input
            label="Branch ID"
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
            error={fe('branchId')}
            hint={hasGlobalScope ? 'Global scope: enter the target branch id.' : 'Enter the branch id.'}
          />
        )}
        <DatePicker label="Start date" value={startDate} onChange={(e) => setStartDate(e.target.value)} error={fe('startDate')} />
      </div>
      <Input
        label="Price"
        inputMode="decimal"
        value={price}
        onChange={(e) => setPrice(e.target.value)}
        placeholder="e.g. 2499.00"
        hint="Contract price as a decimal amount."
        error={fe('price')}
      />
    </FormModal>
  );
}
