'use client';

import { RequirePermission } from '@/components/auth/RequirePermission';
import { ForbiddenState } from '@/components/ui';
import { ChallansView } from '@/features/challans/ChallansView';

export default function ChallansPage() {
  return (
    <RequirePermission anyOf={['inventory:read']} fallback={<ForbiddenState />}>
      <ChallansView />
    </RequirePermission>
  );
}
