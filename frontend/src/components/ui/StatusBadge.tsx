import { Badge, type BadgeTone } from './Badge';
import { humanizeEnum } from '@/lib/format';

/**
 * Maps backend enum values (complaint/claim/AMC statuses, priorities, standings)
 * to a semantic tone. Unknown values fall back to neutral and are humanized, so
 * a new backend status never renders as a broken badge.
 */
const POSITIVE = ['CLOSED', 'RESOLVED', 'COMPLETED', 'ACTIVE', 'APPROVED', 'VERIFIED', 'PAID', 'GOOD', 'SETTLED', 'ACCEPTED', 'CONFIRMED', 'INVOICED', 'HANDED_OVER', 'ELIGIBLE'];
const NEGATIVE = ['CANCELLED', 'REJECTED', 'FAILED', 'EXPIRED', 'INACTIVE', 'BREACHED', 'BLOCKED', 'SUSPENDED', 'VOID', 'REVERSED', 'DISCONTINUED'];
const CAUTION = ['ON_HOLD', 'PENDING', 'EXPIRING', 'AWAITING', 'SUBMITTED', 'DRAFT', 'REVISED', 'WARNING', 'DUE', 'PRESENTED', 'PARTIAL', 'HELD'];
const ACTIVE = ['NEW', 'OPEN', 'ASSIGNED', 'IN_PROGRESS', 'TRIAGED', 'VALIDATED', 'REOPENED', 'SCHEDULED', 'REACHED', 'WORK_STARTED', 'CONVERTED'];

const PRIORITY_TONE: Record<string, BadgeTone> = {
  CRITICAL: 'danger',
  HIGH: 'warning',
  MEDIUM: 'info',
  LOW: 'neutral',
};

function statusTone(value: string): BadgeTone {
  const v = value.toUpperCase();
  if (POSITIVE.includes(v)) return 'success';
  if (NEGATIVE.includes(v)) return 'danger';
  if (CAUTION.includes(v)) return 'warning';
  if (ACTIVE.includes(v)) return 'info';
  return 'neutral';
}

export interface StatusBadgeProps {
  value: string;
  kind?: 'status' | 'priority';
  size?: 'sm' | 'md';
  dot?: boolean;
}

export function StatusBadge({ value, kind = 'status', size = 'md', dot = true }: StatusBadgeProps) {
  const tone = kind === 'priority' ? (PRIORITY_TONE[value.toUpperCase()] ?? 'neutral') : statusTone(value);
  return (
    <Badge tone={tone} size={size} dot={dot}>
      {humanizeEnum(value)}
    </Badge>
  );
}
