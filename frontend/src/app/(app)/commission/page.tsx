'use client';

import { RequirePermission } from '@/components/auth/RequirePermission';
import { ForbiddenState } from '@/components/ui';
import { CommissionView } from '@/features/commission/CommissionView';

export default function CommissionPage() {
  return (
    <RequirePermission anyOf={['commission:read']} fallback={<ForbiddenState />}>
      <CommissionView />
    </RequirePermission>
  );
}
