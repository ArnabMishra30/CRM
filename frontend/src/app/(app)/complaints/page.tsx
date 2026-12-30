'use client';

import { RequirePermission } from '@/components/auth/RequirePermission';
import { ForbiddenState } from '@/components/ui';
import { ComplaintsListView } from '@/features/complaints/ComplaintsListView';

export default function ComplaintsPage() {
  return (
    <RequirePermission anyOf={['complaint:read']} fallback={<ForbiddenState />}>
      <ComplaintsListView />
    </RequirePermission>
  );
}
