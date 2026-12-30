'use client';

import { RequirePermission } from '@/components/auth/RequirePermission';
import { ForbiddenState } from '@/components/ui';
import { ComplaintCreateForm } from '@/features/complaints/ComplaintCreateForm';

export default function NewComplaintPage() {
  return (
    <RequirePermission anyOf={['complaint:write']} fallback={<ForbiddenState />}>
      <ComplaintCreateForm />
    </RequirePermission>
  );
}
