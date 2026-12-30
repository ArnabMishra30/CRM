'use client';

import { PageHeader } from '@/components/layout/PageHeader';
import { EmptyState, Card } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import {
  ComplaintsOverview,
  InventoryPanel,
  AmcPanel,
  TechnicianPanel,
  ClaimsPanel,
} from '../components/reportWidgets';
import { RecentComplaintsWidget } from '../components/RecentComplaintsWidget';

export function ManagementDashboard() {
  const { session, can } = useAuth();
  const firstName = session?.user.fullName?.trim().split(/\s+/)[0] || 'there';

  const canReports = can('report:read');
  const canFinance = can('finance:read');
  const canComplaints = can('complaint:read');
  const hasAny = canReports || canFinance || canComplaints;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={`Welcome back, ${firstName}`}
        description="Operational overview across service, inventory and contracts."
        breadcrumbs={[{ label: 'Dashboard' }]}
      />

      {canReports && <ComplaintsOverview />}

      {(canReports || canFinance) && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {canReports && <InventoryPanel />}
          {canReports && <AmcPanel />}
          {canReports && <TechnicianPanel />}
          {canFinance && <ClaimsPanel />}
        </div>
      )}

      {canComplaints && (
        <RecentComplaintsWidget
          title="Recent complaints"
          description="Latest activity within your scope"
          showBranch
        />
      )}

      {!hasAny && (
        <Card>
          <EmptyState
            title="No dashboards available"
            description="Your account doesn’t have permissions mapped to any dashboard yet. Contact an administrator to get access."
          />
        </Card>
      )}
    </div>
  );
}
