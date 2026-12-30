'use client';

import { useCallback } from 'react';
import { Wrench, AlertTriangle, Info } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { StatCard } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { useApiResource } from '@/hooks/useApiResource';
import { complaintsService } from '@/services/complaints.service';
import { formatNumber } from '@/lib/format';
import { WidgetCard } from '../components/WidgetCard';
import { ComplaintsTable } from '../components/ComplaintsTable';

/**
 * Field-service (technician) experience — mobile-first foundation. Jobs are the
 * complaints the backend returns under the technician's SELF scope (logged-by or
 * assigned); no client-side filter is invented. The full field workflow
 * (check-in, OTP, job reports) is delivered in a later prompt.
 */
export function TechnicianDashboard() {
  const { session } = useAuth();
  const firstName = session?.user.fullName?.trim().split(/\s+/)[0] || 'there';

  const kpiFetcher = useCallback(async () => {
    const [assigned, breached] = await Promise.all([
      complaintsService.list({ pageSize: 1 }),
      complaintsService.list({ pageSize: 1, breached: true }),
    ]);
    return { assigned: assigned.meta.total, breached: breached.meta.total };
  }, []);
  const kpis = useApiResource(kpiFetcher, []);

  const jobsFetcher = useCallback(
    () => complaintsService.list({ page: 1, pageSize: 10, sortBy: 'slaResolutionDueAt', sortDir: 'asc' }),
    [],
  );
  const jobs = useApiResource(jobsFetcher, []);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={`Hi, ${firstName}`}
        description="Your assigned jobs."
        breadcrumbs={[{ label: 'Dashboard' }]}
      />

      <div className="grid grid-cols-2 gap-4">
        <StatCard
          label="Assigned jobs"
          value={kpis.data ? formatNumber(kpis.data.assigned) : '—'}
          icon={Wrench}
          tone="primary"
          loading={kpis.loading}
        />
        <StatCard
          label="SLA breached"
          value={kpis.data ? formatNumber(kpis.data.breached) : '—'}
          icon={AlertTriangle}
          tone="danger"
          loading={kpis.loading}
        />
      </div>

      <WidgetCard title="My jobs" description="Soonest resolution deadline first" minHeight={false}>
        <ComplaintsTable
          data={jobs.data?.rows ?? []}
          loading={jobs.loading}
          error={jobs.error}
          onRetry={jobs.reload}
          emptyTitle="No jobs assigned"
          emptyDescription="You have no complaints assigned to you right now."
        />
      </WidgetCard>

      <div
        role="note"
        className="flex items-start gap-2.5 rounded-md bg-info-soft px-4 py-3 text-sm text-info-ink"
      >
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <span>
          This is the field-service foundation. Job actions — check-in, OTP verification and job reports — arrive in a
          later release.
        </span>
      </div>
    </div>
  );
}
