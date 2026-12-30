'use client';

import { useState } from 'react';
import { Send, RefreshCw, CheckCircle2, XCircle, Ban, BadgeCheck, ChevronDown } from 'lucide-react';
import { Dropdown, Input, Textarea, type DropdownItem } from '@/components/ui';
import { FormModal } from '@/components/forms/FormModal';
import { useAuth } from '@/hooks/useAuth';
import { useMutation } from '@/hooks/useMutation';
import { claimsService, type ClaimDetail } from '@/services/claims.service';

type ActionKey = 'submit' | 'resubmit' | 'ssiApprove' | 'ssiReject' | 'exclude' | 'markClaimed';

export function ClaimActionBar({ claim, onChanged }: { claim: ClaimDetail; onChanged: () => void }) {
  const { can } = useAuth();
  const [action, setAction] = useState<ActionKey | null>(null);
  const [note, setNote] = useState('');
  const [reasonCodeId, setReasonCodeId] = useState('');

  const close = () => {
    setAction(null);
    setNote('');
    setReasonCodeId('');
  };

  const mutation = useMutation(
    async (key: ActionKey) => {
      const id = claim.id;
      switch (key) {
        case 'submit':
          return claimsService.submit(id, { note: note || undefined });
        case 'resubmit':
          return claimsService.resubmit(id, { note: note || undefined });
        case 'ssiApprove':
          return claimsService.ssiApprove(id, { note: note || undefined });
        case 'ssiReject':
          return claimsService.ssiReject(id, { reasonCodeId: reasonCodeId || undefined, note: note || undefined });
        case 'exclude':
          return claimsService.exclude(id, { reasonCodeId: reasonCodeId || undefined, note: note || undefined });
        case 'markClaimed':
          return claimsService.markClaimed(id, { note: note || undefined });
      }
    },
    {
      successMessage: 'Claim updated',
      onSuccess: () => {
        close();
        onChanged();
      },
    },
  );

  const status = claim.status.toUpperCase();
  const items: DropdownItem[] = [];
  if (can('claim:write') && status === 'ELIGIBLE') items.push({ label: 'Submit claim', icon: Send, onSelect: () => setAction('submit') });
  if (can('claim:write') && (status === 'SSI_REJECTED' || status === 'EXCLUDED'))
    items.push({ label: 'Resubmit claim', icon: RefreshCw, onSelect: () => setAction('resubmit') });
  if (can('claim:approve') && (status === 'SUBMITTED' || status === 'RESUBMITTED' || status === 'UNDER_REVIEW')) {
    items.push({ label: 'SSI approve', icon: CheckCircle2, onSelect: () => setAction('ssiApprove') });
    items.push({ label: 'SSI reject', icon: XCircle, onSelect: () => setAction('ssiReject') });
  }
  if ((can('finance:write') || can('claim:approve')) && status === 'SSI_APPROVED')
    items.push({ label: 'Mark claimed', icon: BadgeCheck, onSelect: () => setAction('markClaimed') });
  if (can('claim:write') && status !== 'CLAIMED' && status !== 'EXCLUDED')
    items.push({ label: 'Exclude claim', icon: Ban, destructive: true, onSelect: () => setAction('exclude') });

  if (items.length === 0) return null;

  const meta = ACTION_META[action ?? 'submit'];

  return (
    <>
      <Dropdown
        label="Claim actions"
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
        onSubmit={(e) => {
          e.preventDefault();
          if (action) void mutation.run(action);
        }}
        submitLabel={meta.submitLabel}
        submitting={mutation.loading}
        error={mutation.error}
        destructive={action === 'exclude'}
      >
        {meta.showReason && (
          <Input
            label="Reason code ID (optional)"
            value={reasonCodeId}
            onChange={(e) => setReasonCodeId(e.target.value)}
            hint="No reason-code directory endpoint is exposed; enter an id if you have one."
          />
        )}
        <Textarea label={meta.noteLabel} value={note} onChange={(e) => setNote(e.target.value)} required={meta.noteRequired} />
      </FormModal>
    </>
  );
}

const ACTION_META: Record<
  ActionKey,
  { title: string; description?: string; submitLabel: string; noteLabel: string; noteRequired?: boolean; showReason?: boolean }
> = {
  submit: { title: 'Submit claim', description: 'Submit this eligible claim for SSI review.', submitLabel: 'Submit', noteLabel: 'Note (optional)' },
  resubmit: { title: 'Resubmit claim', submitLabel: 'Resubmit', noteLabel: 'Note (optional)' },
  ssiApprove: { title: 'SSI approve', submitLabel: 'Approve', noteLabel: 'Note (optional)' },
  ssiReject: { title: 'SSI reject', submitLabel: 'Reject', noteLabel: 'Rejection note', noteRequired: true, showReason: true },
  exclude: { title: 'Exclude claim', description: 'Exclude this claim from the cycle. Recorded with a reason.', submitLabel: 'Exclude', noteLabel: 'Reason', noteRequired: true, showReason: true },
  markClaimed: { title: 'Mark claimed', description: 'Record this claim as claimed/settled.', submitLabel: 'Mark claimed', noteLabel: 'Note (optional)' },
};
