import type { SelectOption } from '@/components/ui';
import type { ClaimStatus } from '@/services/claims.service';

export const CLAIM_STATUSES: ClaimStatus[] = [
  'ELIGIBLE',
  'SUBMITTED',
  'RESUBMITTED',
  'SSI_APPROVED',
  'SSI_REJECTED',
  'CLAIMED',
  'UNDER_REVIEW',
  'EXCLUDED',
];

export const CLAIM_STATUS_OPTIONS: SelectOption[] = CLAIM_STATUSES.map((s) => ({
  value: s,
  label: s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
}));

export const MONTH_OPTIONS: SelectOption[] = Array.from({ length: 12 }, (_, i) => ({
  value: String(i + 1),
  label: new Date(2020, i, 1).toLocaleString('en-IN', { month: 'long' }),
}));
