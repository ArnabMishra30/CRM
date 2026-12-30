'use client';

import { RequirePermission } from '@/components/auth/RequirePermission';
import { ForbiddenState } from '@/components/ui';
import { FinanceView } from '@/features/finance/FinanceView';

export default function FinancePage() {
  return (
    <RequirePermission anyOf={['finance:read']} fallback={<ForbiddenState />}>
      <FinanceView />
    </RequirePermission>
  );
}
