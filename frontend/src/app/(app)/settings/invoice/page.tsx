'use client';

import { RequirePermission } from '@/components/auth/RequirePermission';
import { ForbiddenState } from '@/components/ui';
import { InvoiceSettingsView } from '@/features/settings/InvoiceSettingsView';

export default function InvoiceSettingsPage() {
  return (
    <RequirePermission anyOf={['finance:config:read']} fallback={<ForbiddenState />}>
      <InvoiceSettingsView />
    </RequirePermission>
  );
}
