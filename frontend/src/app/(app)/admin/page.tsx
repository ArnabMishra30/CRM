'use client';

import { RequirePermission } from '@/components/auth/RequirePermission';
import { ForbiddenState } from '@/components/ui';
import { AdminView } from '@/features/admin/AdminView';

export default function AdminPage() {
  return (
    <RequirePermission anyOf={['rbac:read']} fallback={<ForbiddenState />}>
      <AdminView />
    </RequirePermission>
  );
}
