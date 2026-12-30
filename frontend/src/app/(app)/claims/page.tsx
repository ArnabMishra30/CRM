'use client';

import { RequirePermission } from '@/components/auth/RequirePermission';
import { ForbiddenState } from '@/components/ui';
import { ClaimsListView } from '@/features/claims/ClaimsListView';

export default function ClaimsPage() {
  return (
    <RequirePermission anyOf={['claim:read', 'finance:read']} fallback={<ForbiddenState />}>
      <ClaimsListView />
    </RequirePermission>
  );
}
