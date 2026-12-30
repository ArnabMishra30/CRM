'use client';

import { useState } from 'react';
import { FormModal } from '@/components/forms/FormModal';
import { EntitySelect, type EntityOption } from '@/components/forms/EntitySelect';
import { Textarea } from '@/components/ui';
import { useMutation } from '@/hooks/useMutation';
import { customerOptions, amcPlanOptions } from '@/features/shared/pickers';
import { amcService } from '@/services/amc.service';

/**
 * Create an AMC lead or order. These endpoints are create-only — the backend
 * exposes NO list GET for leads/orders — so this records the entity and reports
 * success; it never pretends a lead/order list exists.
 */
export function AmcLeadOrderModal({
  open,
  kind,
  onClose,
}: {
  open: boolean;
  kind: 'lead' | 'order';
  onClose: () => void;
}) {
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [customerOpt, setCustomerOpt] = useState<EntityOption | null>(null);
  const [planId, setPlanId] = useState<string | null>(null);
  const [planOpt, setPlanOpt] = useState<EntityOption | null>(null);
  const [note, setNote] = useState('');

  const reset = () => {
    setCustomerId(null);
    setCustomerOpt(null);
    setPlanId(null);
    setPlanOpt(null);
    setNote('');
  };

  const create = useMutation(
    () => {
      const body: Record<string, unknown> = {};
      if (customerId) body.customerId = customerId;
      if (planId) body.amcPlanId = planId;
      if (note.trim()) body.note = note.trim();
      return kind === 'lead' ? amcService.createLead(body) : amcService.createOrder(body);
    },
    {
      successMessage: kind === 'lead' ? 'AMC lead created' : 'AMC order created',
      onSuccess: () => {
        reset();
        onClose();
      },
    },
  );

  const err = create.error;

  return (
    <FormModal
      open={open}
      onClose={() => {
        reset();
        onClose();
      }}
      title={kind === 'lead' ? 'Create AMC lead' : 'Create AMC order'}
      description={
        kind === 'lead'
          ? 'Capture a prospective AMC lead. Leads are not listed by the API after creation.'
          : 'Create an AMC order. Orders are not listed by the API after creation.'
      }
      onSubmit={(e) => {
        e.preventDefault();
        if (customerId) void create.run();
      }}
      submitLabel="Create"
      submitting={create.loading}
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
        error={err?.fieldErrors?.customerId}
      />
      {kind === 'order' && (
        <EntitySelect
          label="AMC plan"
          placeholder="Search plans…"
          value={planId}
          selected={planOpt}
          onChange={(v, opt) => {
            setPlanId(v);
            setPlanOpt(opt);
          }}
          fetchOptions={amcPlanOptions}
          error={err?.fieldErrors?.amcPlanId}
        />
      )}
      <Textarea label="Note" value={note} onChange={(e) => setNote(e.target.value)} />
    </FormModal>
  );
}
