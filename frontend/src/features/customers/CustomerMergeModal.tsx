'use client';

import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { FormModal } from '@/components/forms/FormModal';
import { Textarea } from '@/components/ui';
import { EntitySelect, type EntityOption } from '@/components/forms/EntitySelect';
import { useMutation } from '@/hooks/useMutation';
import { customersService, type CustomerDetail } from '@/services/customers.service';
import { customerOptions } from '@/features/shared/pickers';

/**
 * Merge another (duplicate) customer INTO the current one. The current customer
 * survives; the selected one is marked MERGED. Historical references are
 * preserved server-side (one authoritative CustomerMerge record).
 */
export function CustomerMergeModal({
  open,
  onClose,
  survivor,
  onMerged,
}: {
  open: boolean;
  onClose: () => void;
  survivor: CustomerDetail;
  onMerged: () => void;
}) {
  const [mergedId, setMergedId] = useState<string | null>(null);
  const [mergedOpt, setMergedOpt] = useState<EntityOption | null>(null);
  const [note, setNote] = useState('');

  const merge = useMutation(
    () =>
      customersService.merge({
        survivingCustomerId: survivor.id,
        mergedCustomerId: mergedId as string,
        note: note || undefined,
      }),
    {
      successMessage: 'Customers merged',
      onSuccess: () => {
        onClose();
        onMerged();
      },
    },
  );

  return (
    <FormModal
      open={open}
      onClose={onClose}
      title="Merge duplicate customer"
      description={`Keep “${survivor.fullName}” and merge another record into it.`}
      onSubmit={(e) => {
        e.preventDefault();
        if (mergedId) void merge.run();
      }}
      submitLabel="Merge"
      submitting={merge.loading}
      error={merge.error}
      destructive
    >
      <div role="alert" className="flex items-start gap-2 rounded-md bg-warning-soft px-3.5 py-3 text-sm text-warning-ink">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <span>The selected customer will be marked <strong>MERGED</strong>. This cannot be undone from the UI.</span>
      </div>
      <EntitySelect
        label="Customer to merge into this one"
        required
        placeholder="Search for the duplicate…"
        value={mergedId}
        selected={mergedOpt}
        onChange={(v, opt) => {
          setMergedId(v);
          setMergedOpt(opt);
        }}
        fetchOptions={customerOptions}
        error={merge.error?.fieldErrors?.mergedCustomerId}
      />
      <Textarea label="Reason / note" value={note} onChange={(e) => setNote(e.target.value)} />
    </FormModal>
  );
}
