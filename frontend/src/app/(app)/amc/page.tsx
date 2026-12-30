'use client';

import { RequirePermission } from '@/components/auth/RequirePermission';
import { ForbiddenState } from '@/components/ui';
import { AmcListView } from '@/features/amc/AmcListView';

export default function AmcPage() {
  return (
    <RequirePermission anyOf={['amc:read']} fallback={<ForbiddenState />}>
      <AmcListView />
    </RequirePermission>
  );
}
