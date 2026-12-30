'use client';

import { RequirePermission } from '@/components/auth/RequirePermission';
import { ForbiddenState } from '@/components/ui';
import { PartsCatalogueView } from '@/features/parts-catalogue/PartsCatalogueView';

export default function PartsPage() {
  return (
    <RequirePermission anyOf={['inventory:read']} fallback={<ForbiddenState />}>
      <PartsCatalogueView />
    </RequirePermission>
  );
}
