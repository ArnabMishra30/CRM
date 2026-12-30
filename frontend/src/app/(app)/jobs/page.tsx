'use client';

import { RequirePermission } from '@/components/auth/RequirePermission';
import { ForbiddenState } from '@/components/ui';
import { MyJobsView } from '@/features/jobs/MyJobsView';

export default function JobsPage() {
  return (
    <RequirePermission anyOf={['complaint:work']} fallback={<ForbiddenState />}>
      <MyJobsView />
    </RequirePermission>
  );
}
