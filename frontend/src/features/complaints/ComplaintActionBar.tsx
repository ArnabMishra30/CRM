'use client';

import { useState } from 'react';
import {
  UserPlus,
  Repeat,
  CheckCircle2,
  CalendarClock,
  Package,
  AlertOctagon,
  RotateCcw,
  Lock,
  XCircle,
  ChevronDown,
} from 'lucide-react';
import { Dropdown, Input, Textarea, Checkbox, type DropdownItem } from '@/components/ui';
import { FormModal } from '@/components/forms/FormModal';
import { EntitySelect, type EntityOption } from '@/components/forms/EntitySelect';
import { useAuth } from '@/hooks/useAuth';
import { useMutation } from '@/hooks/useMutation';
import { ApiError } from '@/lib/api-error';
import { complaintsService, type ComplaintDetail } from '@/services/complaints.service';
import { technicianOptions, sparePartOptions } from '@/features/shared/pickers';

type ActionKey =
  | 'assign'
  | 'reassign'
  | 'validate'
  | 'visit'
  | 'part'
  | 'escalate'
  | 'reopen'
  | 'close'
  | 'cancel';

function toIso(local: string): string | undefined {
  if (!local) return undefined;
  const d = new Date(local);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

export function ComplaintActionBar({
  complaint,
  onChanged,
}: {
  complaint: ComplaintDetail;
  onChanged: () => void;
}) {
  const { can } = useAuth();
  const [action, setAction] = useState<ActionKey | null>(null);

  // shared field state
  const [note, setNote] = useState('');
  const [techId, setTechId] = useState<string | null>(null);
  const [techOpt, setTechOpt] = useState<EntityOption | null>(null);
  const [partId, setPartId] = useState<string | null>(null);
  const [partOpt, setPartOpt] = useState<EntityOption | null>(null);
  const [qty, setQty] = useState('1');
  const [chargeable, setChargeable] = useState(false);
  const [when, setWhen] = useState('');
  const [svcCharge, setSvcCharge] = useState('');
  const [svcGstPct, setSvcGstPct] = useState('');
  const [svcInclusive, setSvcInclusive] = useState(false);

  const reset = () => {
    setNote('');
    setTechId(null);
    setTechOpt(null);
    setPartId(null);
    setPartOpt(null);
    setQty('1');
    setChargeable(false);
    setWhen('');
    setSvcCharge('');
    setSvcGstPct('');
    setSvcInclusive(false);
  };

  const close = () => {
    setAction(null);
    reset();
  };

  const mutation = useMutation(
    async (key: ActionKey) => {
      const id = complaint.id;
      switch (key) {
        case 'assign':
          if (!techId) throw fieldRequired('technicianId');
          return complaintsService.assign(id, {
            technicianId: techId,
            slaDueAt: toIso(when),
            serviceCharge: svcCharge === '' ? undefined : Number(svcCharge),
            serviceChargeGstPct: svcGstPct === '' ? undefined : Number(svcGstPct),
            serviceChargeGstInclusive: svcInclusive,
          });
        case 'reassign':
          if (!techId) throw fieldRequired('technicianId');
          return complaintsService.reassign(id, { technicianId: techId, note: note || undefined });
        case 'validate':
          return complaintsService.validate(id, note ? { note } : {});
        case 'visit':
          return complaintsService.scheduleVisit(id, {
            scheduledAt: toIso(when),
            technicianId: techId ?? undefined,
          });
        case 'part':
          if (!partId) throw fieldRequired('sparePartId');
          return complaintsService.requestPart(id, {
            sparePartId: partId,
            quantity: Number(qty) || 1,
            isChargeable: chargeable,
          });
        case 'escalate':
          return complaintsService.raiseEscalation(id, note ? { note } : {});
        case 'reopen':
          return complaintsService.reopen(id, { note: note || undefined });
        case 'close':
          return complaintsService.close(id, { note: note || undefined });
        case 'cancel':
          return complaintsService.cancel(id, { note: note || undefined });
      }
    },
    {
      successMessage: 'Complaint updated',
      onSuccess: () => {
        close();
        onChanged();
      },
    },
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (action) void mutation.run(action);
  };

  const status = complaint.status.toUpperCase();
  const hasAssignment = Boolean(complaint.currentAssignment?.technician || complaint.currentAssignmentId);
  const terminal = status === 'CLOSED' || status === 'CANCELLED';

  // Build the permitted + status-appropriate action menu.
  const items: DropdownItem[] = [];
  if (can('complaint:assign') && !terminal && !hasAssignment) {
    items.push({ label: 'Assign technician', icon: UserPlus, onSelect: () => setAction('assign') });
  }
  if (can('complaint:assign') && !terminal && hasAssignment) {
    items.push({ label: 'Reassign technician', icon: Repeat, onSelect: () => setAction('reassign') });
  }
  if (can('complaint:validate') && !terminal) {
    items.push({ label: 'Validate complaint', icon: CheckCircle2, onSelect: () => setAction('validate') });
  }
  if ((can('complaint:assign') || can('complaint:write')) && !terminal) {
    items.push({ label: 'Schedule visit', icon: CalendarClock, onSelect: () => setAction('visit') });
  }
  if (can('complaint:parts') && !terminal) {
    items.push({ label: 'Request part', icon: Package, onSelect: () => setAction('part') });
  }
  if (can('complaint:write') && !terminal) {
    items.push({ label: 'Raise escalation', icon: AlertOctagon, onSelect: () => setAction('escalate') });
  }
  if (can('complaint:close') && status === 'VERIFIED') {
    items.push({ label: 'Close complaint', icon: Lock, onSelect: () => setAction('close') });
  }
  if (can('complaint:reopen') && (status === 'VERIFIED' || status === 'CLOSED' || status === 'COMPLETED')) {
    items.push({ label: 'Reopen complaint', icon: RotateCcw, onSelect: () => setAction('reopen') });
  }
  if ((can('complaint:write') || can('complaint:validate')) && !terminal) {
    items.push({ label: 'Cancel complaint', icon: XCircle, destructive: true, onSelect: () => setAction('cancel') });
  }

  if (items.length === 0) return null;

  const meta = ACTION_META[action ?? 'assign'];

  return (
    <>
      <Dropdown
        label="Complaint actions"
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
        title={meta.title}
        description={meta.description}
        onSubmit={submit}
        submitLabel={meta.submitLabel}
        submitting={mutation.loading}
        error={mutation.error}
        destructive={action === 'cancel'}
      >
        {(action === 'assign' || action === 'reassign') && (
          <EntitySelect
            label="Technician"
            required
            placeholder="Search technicians…"
            value={techId}
            selected={techOpt}
            onChange={(v, opt) => {
              setTechId(v);
              setTechOpt(opt);
            }}
            fetchOptions={technicianOptions}
            error={mutation.error?.fieldErrors?.technicianId}
          />
        )}
        {action === 'assign' && (
          <>
            <Input
              label="SLA due (optional)"
              type="datetime-local"
              value={when}
              onChange={(e) => setWhen(e.target.value)}
            />
            <div className="rounded-lg bg-surface-sunken p-3">
              <p className="mb-2 text-sm font-semibold text-ink">Service / labour charge (optional)</p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Input label="Amount (₹)" type="number" min={0} step="0.01" value={svcCharge} onChange={(e) => setSvcCharge(e.target.value)} />
                <Input label="GST %" type="number" min={0} max={100} step="0.01" value={svcGstPct} onChange={(e) => setSvcGstPct(e.target.value)} />
                <div className="flex items-end pb-2">
                  <Checkbox label="GST incl." checked={svcInclusive} onChange={(e) => setSvcInclusive(e.target.checked)} />
                </div>
              </div>
              <p className="mt-1 text-xs text-ink-subtle">Added to the customer&apos;s bill as a labour line. Leave blank for no charge.</p>
            </div>
          </>
        )}
        {action === 'visit' && (
          <>
            <Input
              label="Scheduled for (optional)"
              type="datetime-local"
              value={when}
              onChange={(e) => setWhen(e.target.value)}
            />
            <EntitySelect
              label="Technician (optional)"
              placeholder="Search technicians…"
              value={techId}
              selected={techOpt}
              onChange={(v, opt) => {
                setTechId(v);
                setTechOpt(opt);
              }}
              fetchOptions={technicianOptions}
            />
          </>
        )}
        {action === 'part' && (
          <>
            <EntitySelect
              label="Spare part"
              required
              placeholder="Search parts…"
              value={partId}
              selected={partOpt}
              onChange={(v, opt) => {
                setPartId(v);
                setPartOpt(opt);
              }}
              fetchOptions={sparePartOptions}
              error={mutation.error?.fieldErrors?.sparePartId}
            />
            <Input
              label="Quantity"
              type="number"
              min={1}
              value={qty}
              onChange={(e) => setQty(e.target.value)}
            />
            <Checkbox label="Chargeable to customer" checked={chargeable} onChange={(e) => setChargeable(e.target.checked)} />
          </>
        )}
        {meta.showNote && (
          <Textarea
            label={meta.noteLabel}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={meta.notePlaceholder}
            required={meta.noteRequired}
          />
        )}
      </FormModal>
    </>
  );
}

function fieldRequired(field: string) {
  return new ApiError({
    code: 'VALIDATION_ERROR',
    message: 'Please complete the required fields.',
    status: 0,
    details: { [field]: 'Required' },
  });
}

const ACTION_META: Record<
  ActionKey,
  {
    title: string;
    description?: string;
    submitLabel: string;
    showNote: boolean;
    noteLabel: string;
    notePlaceholder?: string;
    noteRequired?: boolean;
  }
> = {
  assign: { title: 'Assign technician', submitLabel: 'Assign', showNote: false, noteLabel: 'Note' },
  reassign: {
    title: 'Reassign technician',
    description: 'Move this complaint to a different technician.',
    submitLabel: 'Reassign',
    showNote: true,
    noteLabel: 'Reason / note',
  },
  validate: {
    title: 'Validate complaint',
    description: 'Confirm the complaint details are correct and ready to proceed.',
    submitLabel: 'Validate',
    showNote: true,
    noteLabel: 'Note (optional)',
  },
  visit: { title: 'Schedule a service visit', submitLabel: 'Schedule', showNote: false, noteLabel: 'Note' },
  part: {
    title: 'Request a part',
    description: 'Raise a part request against this complaint for approval.',
    submitLabel: 'Request',
    showNote: false,
    noteLabel: 'Note',
  },
  escalate: {
    title: 'Raise an escalation',
    submitLabel: 'Escalate',
    showNote: true,
    noteLabel: 'Escalation reason',
    noteRequired: true,
  },
  reopen: {
    title: 'Reopen complaint',
    description: 'Reopening requires a reason and is recorded in the activity log.',
    submitLabel: 'Reopen',
    showNote: true,
    noteLabel: 'Reason for reopening',
    noteRequired: true,
  },
  close: {
    title: 'Close complaint',
    description: 'Only a verified complaint can be closed.',
    submitLabel: 'Close',
    showNote: true,
    noteLabel: 'Closing note (optional)',
  },
  cancel: {
    title: 'Cancel complaint',
    description: 'This cancels the complaint. The reason is recorded.',
    submitLabel: 'Cancel complaint',
    showNote: true,
    noteLabel: 'Reason for cancellation',
    noteRequired: true,
  },
};
