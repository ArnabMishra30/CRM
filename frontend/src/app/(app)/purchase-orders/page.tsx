'use client';

import { RequirePermission } from '@/components/auth/RequirePermission';
import { ForbiddenState } from '@/components/ui';
import { PurchaseOrdersView } from '@/features/purchase-orders/PurchaseOrdersView';

export default function PurchaseOrdersPage() {
  return (
    <RequirePermission anyOf={['inventory:read']} fallback={<ForbiddenState />}>
      <PurchaseOrdersView />
    </RequirePermission>
  );
}
