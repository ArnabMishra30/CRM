'use client';

import { RequirePermission } from '@/components/auth/RequirePermission';
import { ForbiddenState } from '@/components/ui';
import { InventoryView } from '@/features/inventory/InventoryView';

export default function InventoryPage() {
  return (
    <RequirePermission anyOf={['inventory:read']} fallback={<ForbiddenState />}>
      <InventoryView />
    </RequirePermission>
  );
}
