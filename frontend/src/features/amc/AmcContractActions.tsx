'use client';

import { useState } from 'react';
import { ChevronDown, RefreshCw, Wallet, ArrowRightLeft } from 'lucide-react';
import { Dropdown, Select, Input, Textarea, DatePicker, type DropdownItem } from '@/components/ui';
import { FormModal } from '@/components/forms/FormModal';
import { useMutation } from '@/hooks/useMutation';
import { amcService, type AmcContractDetail } from '@/services/amc.service';
import { AMC_STATUS_OPTIONS } from './constants';

type ActionKey = 'transition' | 'payment' | 'renew';

export function AmcContractActions({
  contract,
  onChanged,
}: {
  contract: AmcContractDetail;
  onChanged: () => void;
}) {
  const [action, setAction] = useState<ActionKey | null>(null);
  const [toStatus, setToStatus] = useState('');
  const [note, setNote] = useState('');
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState('');
  const [reference, setReference] = useState('');
  const [startDate, setStartDate] = useState('');
  const [price, setPrice] = useState('');

  const reset = () => {
    setToStatus('');
    setNote('');
    setAmount('');
    setMode('');
    setReference('');
    setStartDate('');
    setPrice('');
  };
  const close = () => {
    setAction(null);
    reset();
  };

  const mutation = useMutation(
    (key: ActionKey) => {
      const id = contract.id;
      if (key === 'transition') return amcService.transitionContract(id, { toStatus, note: note || undefined });
      if (key === 'payment') {
        const body: Record<string, unknown> = {};
        if (amount.trim()) body.amount = amount.trim();
        if (mode.trim()) body.mode = mode.trim();
        if (reference.trim()) body.reference = reference.trim();
        return amcService.payContract(id, body);
      }
      const body: Record<string, unknown> = {};
      if (price.trim()) body.price = price.trim();
      if (startDate) body.startDate = startDate;
      if (note.trim()) body.note = note.trim();
      return amcService.renewContract(id, body);
    },
    {
      successMessage: 'Contract updated',
      onSuccess: () => {
        close();
        onChanged();
      },
    },
  );

  const items: DropdownItem[] = [
    { label: 'Transition status', icon: ArrowRightLeft, onSelect: () => setAction('transition') },
    { label: 'Record payment', icon: Wallet, onSelect: () => setAction('payment') },
    { label: 'Renew contract', icon: RefreshCw, onSelect: () => setAction('renew') },
  ];

  const titles: Record<ActionKey, string> = {
    transition: 'Transition contract status',
    payment: 'Record a payment',
    renew: 'Renew contract',
  };

  return (
    <>
      <Dropdown
        label="Contract actions"
        align="end"
        items={items}
        trigger={
          <span className="focus-ring inline-flex h-11 items-center gap-2 rounded-md bg-primary px-4 text-base font-medium text-white shadow-neu-sm hover:bg-primary-hover">
            Actions
            <ChevronDown className="h-4 w-4" aria-hidden />
          </span>
        }
      />
      <FormModal
        open={action !== null}
        onClose={close}
        title={action ? titles[action] : ''}
        description={
          action === 'payment'
            ? 'Payment is recorded separately from the contract status.'
            : undefined
        }
        onSubmit={(e) => {
          e.preventDefault();
          if (action) void mutation.run(action);
        }}
        submitLabel={action === 'transition' ? 'Transition' : action === 'payment' ? 'Record payment' : 'Renew'}
        submitting={mutation.loading}
        error={mutation.error}
      >
        {action === 'transition' && (
          <>
            <Select
              label="New status"
              required
              options={AMC_STATUS_OPTIONS}
              placeholder="Select status"
              value={toStatus}
              onChange={(e) => setToStatus(e.target.value)}
              error={mutation.error?.fieldErrors?.toStatus}
            />
            <Textarea label="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
          </>
        )}
        {action === 'payment' && (
          <>
            <Input label="Amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="e.g. 2499.00" />
            <Input label="Mode" value={mode} onChange={(e) => setMode(e.target.value)} placeholder="e.g. UPI, CARD, CASH" />
            <Input label="Reference" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Transaction reference" />
          </>
        )}
        {action === 'renew' && (
          <>
            <Input label="Renewal price (optional)" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
            <DatePicker label="New start date (optional)" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            <Textarea label="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
          </>
        )}
      </FormModal>
    </>
  );
}
