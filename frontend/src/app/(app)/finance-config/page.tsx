'use client';

import { RequirePermission } from '@/components/auth/RequirePermission';
import { ForbiddenState } from '@/components/ui';
import { FinanceConfigView } from '@/features/finance-config/FinanceConfigView';

export default function FinanceConfigPage() {
  return (
    <RequirePermission anyOf={['finance:config:read']} fallback={<ForbiddenState />}>
      <FinanceConfigView />
    </RequirePermission>
  );
}
