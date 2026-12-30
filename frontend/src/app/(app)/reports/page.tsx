'use client';

import { RequirePermission } from '@/components/auth/RequirePermission';
import { ForbiddenState } from '@/components/ui';
import { ReportsView } from '@/features/reports/ReportsView';

export default function ReportsPage() {
  return (
    <RequirePermission anyOf={['report:read', 'finance:read']} fallback={<ForbiddenState />}>
      <ReportsView />
    </RequirePermission>
  );
}
