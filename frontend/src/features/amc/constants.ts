import type { SelectOption } from '@/components/ui';
import type { AmcContractStatus } from '@/services/amc.service';

/** AMC contract lifecycle statuses (distinct from payment status). */
export const AMC_CONTRACT_STATUSES: AmcContractStatus[] = [
  'ACTIVE',
  'EXPIRING',
  'EXPIRED',
  'RENEWED',
  'LAPSED',
  'CANCELLED',
];

export const AMC_STATUS_OPTIONS: SelectOption[] = AMC_CONTRACT_STATUSES.map((s) => ({
  value: s,
  label: s.charAt(0) + s.slice(1).toLowerCase(),
}));
