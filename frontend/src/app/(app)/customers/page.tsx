'use client';

import { RequirePermission } from '@/components/auth/RequirePermission';
import { ForbiddenState } from '@/components/ui';
import { CustomersListView } from '@/features/customers/CustomersListView';

export default function CustomersPage() {
  return (
    <RequirePermission anyOf={['customer:read']} fallback={<ForbiddenState />}>
      <CustomersListView />
    </RequirePermission>
  );
}
