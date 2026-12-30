'use client';

import { RequirePermission } from '@/components/auth/RequirePermission';
import { ForbiddenState } from '@/components/ui';
import { SalesView } from '@/features/sales/SalesView';

export default function SalesPage() {
  return (
    <RequirePermission anyOf={['sales:read']} fallback={<ForbiddenState />}>
      <SalesView />
    </RequirePermission>
  );
}
