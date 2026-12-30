'use client';

import { RequirePermission } from '@/components/auth/RequirePermission';
import { ForbiddenState } from '@/components/ui';
import { PayrollView } from '@/features/payroll/PayrollView';

export default function PayrollPage() {
  return (
    <RequirePermission anyOf={['payroll:read', 'payroll:config', 'payroll:process']} fallback={<ForbiddenState />}>
      <PayrollView />
    </RequirePermission>
  );
}
