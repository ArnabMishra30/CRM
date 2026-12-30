'use client';

import { RequirePermission } from '@/components/auth/RequirePermission';
import { ForbiddenState } from '@/components/ui';
import { TechniciansListView } from '@/features/technicians/TechniciansListView';

export default function TechniciansPage() {
  return (
    <RequirePermission anyOf={['technician:read']} fallback={<ForbiddenState />}>
      <TechniciansListView />
    </RequirePermission>
  );
}
