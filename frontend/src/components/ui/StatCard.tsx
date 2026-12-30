import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Card } from './Card';
import { Skeleton } from './Skeleton';

export interface StatCardProps {
  label: string;
  value: React.ReactNode;
  icon?: LucideIcon;
  tone?: 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';
  hint?: string;
  loading?: boolean;
  className?: string;
}

const ICON_TONE: Record<NonNullable<StatCardProps['tone']>, string> = {
  primary: 'bg-primary-soft text-primary-ink',
  success: 'bg-success-soft text-success-ink',
  warning: 'bg-warning-soft text-warning-ink',
  danger: 'bg-danger-soft text-danger-ink',
  info: 'bg-info-soft text-info-ink',
  neutral: 'bg-surface-sunken text-ink-muted',
};

export function StatCard({ label, value, icon: Icon, tone = 'primary', hint, loading, className }: StatCardProps) {
  return (
    <Card padding="md" className={cn('flex items-start justify-between gap-3', className)}>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-ink-muted">{label}</p>
        {loading ? (
          <Skeleton className="mt-2 h-8 w-20" />
        ) : (
          <p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{value}</p>
        )}
        {hint && !loading && <p className="mt-1 text-xs text-ink-subtle">{hint}</p>}
      </div>
      {Icon && (
        <span className={cn('inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md', ICON_TONE[tone])}>
          <Icon className="h-5 w-5" aria-hidden />
        </span>
      )}
    </Card>
  );
}
