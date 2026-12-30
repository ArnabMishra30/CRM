'use client';

import { RequirePermission } from '@/components/auth/RequirePermission';
import { ForbiddenState } from '@/components/ui';
import { HrView } from '@/features/hr/HrView';

export default function HrPage() {
  return (
    <RequirePermission anyOf={['hr:read']} fallback={<ForbiddenState />}>
      <HrView />
    </RequirePermission>
  );
}
