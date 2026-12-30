'use client';

import { RequirePermission } from '@/components/auth/RequirePermission';
import { ForbiddenState } from '@/components/ui';
import { IntegrationsView } from '@/features/integration/IntegrationsView';

export default function IntegrationsPage() {
  return (
    <RequirePermission anyOf={['rbac:manage']} fallback={<ForbiddenState />}>
      <IntegrationsView />
    </RequirePermission>
  );
}
