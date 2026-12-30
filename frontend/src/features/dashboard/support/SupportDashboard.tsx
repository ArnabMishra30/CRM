'use client';

import { useCallback, useMemo, useState } from 'react';
import { ClipboardList, AlertTriangle } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { StatCard, Tabs, type TabItem } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { useApiResource } from '@/hooks/useApiResource';
import { complaintsService, type ComplaintListParams } from '@/services/complaints.service';
import { formatNumber } from '@/lib/format';
import { WidgetCard } from '../components/WidgetCard';
import { ComplaintsTable } from '../components/ComplaintsTable';
import { ComplaintsOverview } from '../components/reportWidgets';

const QUEUE_TABS: TabItem[] = [
  { value: 'all', label: 'All open' },
  { value: 'breached', label: 'SLA breached' },
  { value: 'critical', label: 'Critical' },
  { value: 'high', label: 'High priority' },
];

const QUEUE_PARAMS: Record<string, ComplaintListParams> = {
  all: {},
  breached: { breached: true },
  critical: { priority: 'CRITICAL' },
  high: { priority: 'HIGH' },
};

/** Operations/support experience: live counts + a filterable work queue. */
export function SupportDashboard() {
  const { session, can } = useAuth();
  const firstName = session?.user.fullName?.trim().split(/\s+/)[0] || 'there';
  const canComplaints = can('complaint:read');
  const canReports = can('report:read');

  // Headline counts derived from the complaints list (complaint:read).
  const kpiFetcher = useCallback(
    async () => {
      const [total, breached] = await Promise.all([
        complaintsService.list({ pageSize: 1 }),
        complaintsService.list({ pageSize: 1, breached: true }),
      ]);
      return { total: total.meta.total, breached: breached.meta.total };
    },
    [],
  );
  const kpis = useApiResource(kpiFetcher, []);

  // Work queue.
  const [tab, setTab] = useState('all');
  const queueParams = QUEUE_PARAMS[tab];
  const queueKey = JSON.stringify(queueParams);
  const queueFetcher = useCallback(
    () => complaintsService.list({ page: 1, pageSize: 10, sortBy: 'createdAt', sortDir: 'desc', ...queueParams }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [queueKey],
  );
  const queue = useApiResource(queueFetcher, [queueKey]);

  const kpiError = kpis.error;
  const forbidden = kpiError?.isForbidden;

  const tabsNode = useMemo(
    () => <Tabs tabs={QUEUE_TABS} value={tab} onChange={setTab} aria-label="Complaint work queues" />,
    [tab],
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={`Hello, ${firstName}`}
        description="Your service queue at a glance."
        breadcrumbs={[{ label: 'Dashboard' }]}
      />

      {canComplaints && !forbidden && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <StatCard
            label="Complaints in scope"
            value={kpis.data ? formatNumber(kpis.data.total) : '—'}
            icon={ClipboardList}
            tone="primary"
            loading={kpis.loading}
            hint="Within your branch/assignment scope"
          />
          <StatCard
            label="SLA breached"
            value={kpis.data ? formatNumber(kpis.data.breached) : '—'}
            icon={AlertTriangle}
            tone="danger"
            loading={kpis.loading}
          />
        </div>
      )}

      {canReports && <ComplaintsOverview />}

      <WidgetCard title="Work queue" action={tabsNode} minHeight={false}>
        <ComplaintsTable
          data={queue.data?.rows ?? []}
          loading={queue.loading}
          error={queue.error}
          onRetry={queue.reload}
          showBranch
          emptyTitle="Nothing in this queue"
          emptyDescription="There are no complaints matching this filter in your scope."
        />
      </WidgetCard>
    </div>
  );
}
