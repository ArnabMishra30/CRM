'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { FormModal } from '@/components/forms/FormModal';
import { Input, Textarea } from '@/components/ui';
import { useMutation } from '@/hooks/useMutation';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { customersService, type Customer, type CustomerDetail } from '@/services/customers.service';

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: (customer: Customer) => void;
  /** Present → edit mode. */
  customer?: CustomerDetail | Customer;
}

export function CustomerFormModal({ open, onClose, onSaved, customer }: Props) {
  const isEdit = Boolean(customer);
  const [fullName, setFullName] = useState('');
  const [primaryPhone, setPrimaryPhone] = useState('');
  const [altPhone, setAltPhone] = useState('');
  const [email, setEmail] = useState('');
  const [source, setSource] = useState('');
  const [notes, setNotes] = useState('');
  const [dupes, setDupes] = useState<Customer[]>([]);

  useEffect(() => {
    if (!open) return;
    setFullName(customer?.fullName ?? '');
    setPrimaryPhone(customer?.primaryPhone ?? '');
    setAltPhone(customer?.altPhone ?? '');
    setEmail(customer?.email ?? '');
    setSource(customer?.source ?? '');
    setNotes(customer?.notes ?? '');
    setDupes([]);
  }, [open, customer]);

  // Duplicate detection on create (by phone).
  const debouncedPhone = useDebouncedValue(primaryPhone, 400);
  useEffect(() => {
    if (isEdit || !open) return;
    const phone = debouncedPhone.trim();
    if (phone.length < 6) {
      setDupes([]);
      return;
    }
    let active = true;
    customersService
      .duplicates(phone)
      .then((rows) => active && setDupes(rows))
      .catch(() => active && setDupes([]));
    return () => {
      active = false;
    };
  }, [debouncedPhone, isEdit, open]);

  const save = useMutation(
    async () => {
      if (isEdit && customer) {
        return customersService.update(customer.id, {
          fullName,
          primaryPhone,
          altPhone: altPhone || null,
          email: email || null,
          notes: notes || null,
        });
      }
      return customersService.create({
        fullName,
        primaryPhone,
        altPhone: altPhone || undefined,
        email: email || undefined,
        source: source || undefined,
        notes: notes || undefined,
      });
    },
    {
      successMessage: isEdit ? 'Customer updated' : 'Customer registered',
      onSuccess: (c) => {
        onSaved(c);
        onClose();
      },
    },
  );

  const err = save.error;
  const fe = (name: string) => err?.fieldErrors?.[name];

  return (
    <FormModal
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit customer' : 'Register customer'}
      description={isEdit ? undefined : 'Create a new customer record.'}
      onSubmit={(e) => {
        e.preventDefault();
        void save.run();
      }}
      submitLabel={isEdit ? 'Save changes' : 'Register'}
      submitting={save.loading}
      error={err}
    >
      <Input label="Full name" required value={fullName} onChange={(e) => setFullName(e.target.value)} error={fe('fullName')} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input label="Primary phone" required value={primaryPhone} onChange={(e) => setPrimaryPhone(e.target.value)} error={fe('primaryPhone')} />
        <Input label="Alternate phone" value={altPhone} onChange={(e) => setAltPhone(e.target.value)} error={fe('altPhone')} />
      </div>
      {!isEdit && dupes.length > 0 && (
        <div role="alert" className="rounded-md bg-warning-soft px-3.5 py-3 text-sm text-warning-ink">
          <p className="flex items-center gap-2 font-medium">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />
            {dupes.length} existing customer{dupes.length > 1 ? 's' : ''} with this phone
          </p>
          <ul className="mt-1.5 list-disc pl-6">
            {dupes.slice(0, 4).map((d) => (
              <li key={d.id}>
                {d.fullName} · {d.customerCode}
              </li>
            ))}
          </ul>
          <p className="mt-1 text-xs">Check these before creating a duplicate record.</p>
        </div>
      )}
      <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={fe('email')} />
      {!isEdit && <Input label="Source" value={source} onChange={(e) => setSource(e.target.value)} placeholder="e.g. PHONE, WALK_IN" error={fe('source')} />}
      <Textarea label="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} error={fe('notes')} />
    </FormModal>
  );
}
