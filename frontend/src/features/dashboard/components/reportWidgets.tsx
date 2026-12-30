'use client';

import { useCallback } from 'react';
import { ClipboardList, DoorOpen, AlertTriangle, PackageSearch, ShieldCheck, UserCog, ReceiptText } from 'lucide-react';
import { StatCard, Badge } from '@/components/ui';
import { useApiResource } from '@/hooks/useApiResource';
import { reportsService } from '@/services/reports.service';
import { formatMoney, formatNumber, humanizeEnum } from '@/lib/format';
import { DonutChart, CHART_SEQUENCE, CHART_COLORS, type DonutSlice } from '@/components/charts/DonutChart';
import { WidgetCard } from './WidgetCard';
import { BreakdownList } from './BreakdownList';

const PRIORITY_COLOR: Record<string, string> = {
  CRITICAL: CHART_COLORS.danger,
  HIGH: CHART_COLORS.warning,
  MEDIUM: CHART_COLORS.info,
  LOW: CHART_COLORS.neutral,
};

function toSlices(rec: Record<string, number> | undefined, priority = false): DonutSlice[] {
  if (!rec) return [];
  return Object.entries(rec).map(([k, v], i) => ({
    label: humanizeEnum(k),
    value: v,
    color: priority ? (PRIORITY_COLOR[k.toUpperCase()] ?? CHART_SEQUENCE[i % CHART_SEQUENCE.length]) : CHART_SEQUENCE[i % CHART_SEQUENCE.length],
  }));
}

/** Complaints KPIs + status/priority breakdowns, from a single summary fetch. */
export function ComplaintsOverview() {
  const fetcher = useCallback(() => reportsService.complaintSummary(), []);
  const { data, loading, error, reload } = useApiResource(fetcher, []);

  if (error) {
    return (
      <WidgetCard title="Complaints overview" error={error} onRetry={reload}>
        <div />
      </WidgetCard>
    );
  }

  return (
    <section className="flex flex-col gap-5" aria-label="Complaints overview">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Total complaints"
          value={data ? formatNumber(data.total) : '—'}
          icon={ClipboardList}
          tone="primary"
          loading={loading}
        />
        <StatCard
          label="Open"
          value={data ? formatNumber(data.open) : '—'}
          icon={DoorOpen}
          tone="info"
          loading={loading}
          hint="Not closed or cancelled"
        />
        <StatCard
          label="SLA breached"
          value={data ? formatNumber(data.slaBreached) : '—'}
          icon={AlertTriangle}
          tone="danger"
          loading={loading}
        />
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <WidgetCard title="Complaints by status" loading={loading} minHeight={false}>
          {data && Object.keys(data.byStatus ?? {}).length > 0 ? (
            <DonutChart slices={toSlices(data.byStatus)} centerLabel="complaints" />
          ) : (
            <BreakdownList data={data?.byStatus ?? {}} kind="status" />
          )}
        </WidgetCard>
        <WidgetCard title="Complaints by priority" loading={loading} minHeight={false}>
          {data && Object.keys(data.byPriority ?? {}).length > 0 ? (
            <DonutChart slices={toSlices(data.byPriority, true)} centerLabel="complaints" />
          ) : (
            <BreakdownList data={data?.byPriority ?? {}} kind="priority" />
          )}
        </WidgetCard>
      </div>
    </section>
  );
}

export function InventoryPanel() {
  const fetcher = useCallback(() => reportsService.inventorySummary(), []);
  const { data, loading, error, reload } = useApiResource(fetcher, []);
  return (
    <WidgetCard title="Inventory" description="Stock balances by condition" loading={loading} error={error} onRetry={reload}>
      <div className="flex flex-col gap-4">
        <StatCard
          label="Zero or negative stock lines"
          value={data ? formatNumber(data.zeroOrNegativeLines) : '—'}
          icon={PackageSearch}
          tone={data && data.zeroOrNegativeLines > 0 ? 'warning' : 'neutral'}
        />
        <ul className="flex flex-col gap-2">
          {(data?.byCondition ?? []).map((row) => (
            <li
              key={row.condition}
              className="flex items-center justify-between rounded-md bg-surface-sunken/60 px-3 py-2"
            >
              <span className="text-sm font-medium text-ink">{humanizeEnum(row.condition)}</span>
              <span className="flex items-center gap-2 text-sm">
                <span className="tabular-nums text-ink">{formatNumber(row.quantity)}</span>
                {row.reserved > 0 && <Badge tone="info" size="sm">{formatNumber(row.reserved)} reserved</Badge>}
              </span>
            </li>
          ))}
          {data && data.byCondition.length === 0 && <li className="text-sm text-ink-subtle">No stock recorded.</li>}
        </ul>
      </div>
    </WidgetCard>
  );
}

export function AmcPanel() {
  const fetcher = useCallback(() => reportsService.amcSummary(), []);
  const { data, loading, error, reload } = useApiResource(fetcher, []);
  return (
    <WidgetCard title="AMC contracts" description="Contract status & renewals" loading={loading} error={error} onRetry={reload}>
      <div className="flex flex-col gap-4">
        <StatCard
          label="Expiring in 30 days"
          value={data ? formatNumber(data.expiringIn30Days) : '—'}
          icon={ShieldCheck}
          tone={data && data.expiringIn30Days > 0 ? 'warning' : 'success'}
        />
        <BreakdownList data={data?.byStatus ?? {}} kind="status" emptyLabel="No contracts" />
      </div>
    </WidgetCard>
  );
}

export function TechnicianPanel() {
  const fetcher = useCallback(() => reportsService.technicianPerformance(), []);
  const { data, loading, error, reload } = useApiResource(fetcher, []);
  return (
    <WidgetCard title="Technicians" description="By standing" loading={loading} error={error} onRetry={reload}>
      <div className="flex flex-col gap-4">
        <StatCard
          label="Technicians"
          value={data ? formatNumber(Object.values(data.byStanding).reduce((a, b) => a + b, 0)) : '—'}
          icon={UserCog}
          tone="primary"
        />
        <BreakdownList data={data?.byStanding ?? {}} kind="status" emptyLabel="No technicians" />
      </div>
    </WidgetCard>
  );
}

export function ClaimsPanel() {
  const fetcher = useCallback(() => reportsService.claimSummary(), []);
  const { data, loading, error, reload } = useApiResource(fetcher, []);
  return (
    <WidgetCard title="Claims" description="Payout summary" loading={loading} error={error} onRetry={reload}>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <StatCard label="Total claims" value={data ? formatNumber(data.totalClaims) : '—'} icon={ReceiptText} tone="primary" />
          <StatCard label="Total payout" value={data ? formatMoney(data.totalPayout) : '—'} tone="success" />
        </div>
        <ul className="flex flex-col gap-2">
          {(data?.byStatus ?? []).map((row) => (
            <li key={row.status} className="flex items-center justify-between rounded-md bg-surface-sunken/60 px-3 py-2">
              <span className="text-sm font-medium text-ink">{humanizeEnum(row.status)}</span>
              <span className="flex items-center gap-3 text-sm">
                <span className="tabular-nums text-ink-muted">{formatNumber(row.count)}</span>
                <span className="font-medium tabular-nums text-ink">{formatMoney(row.payout)}</span>
              </span>
            </li>
          ))}
          {data && data.byStatus.length === 0 && <li className="text-sm text-ink-subtle">No claims recorded.</li>}
        </ul>
      </div>
    </WidgetCard>
  );
}
