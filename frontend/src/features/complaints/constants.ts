import type { SelectOption } from '@/components/ui';

/** Complaint lifecycle statuses (Completed → Verified → Closed; no Handover). */
export const COMPLAINT_STATUSES = [
  'NEW',
  'OPEN',
  'ASSIGNED',
  'IN_PROGRESS',
  'ON_HOLD',
  'COMPLETED',
  'VERIFIED',
  'CLOSED',
  'CANCELLED',
  'REOPENED',
] as const;

export const COMPLAINT_STATUS_OPTIONS: SelectOption[] = COMPLAINT_STATUSES.map((s) => ({
  value: s,
  label: s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
}));

export const PRIORITY_OPTIONS: SelectOption[] = [
  { value: 'LOW', label: 'Low' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'HIGH', label: 'High' },
  { value: 'CRITICAL', label: 'Critical' },
];
