'use client';

import { useParams } from 'next/navigation';
import { RequirePermission } from '@/components/auth/RequirePermission';
import { ForbiddenState } from '@/components/ui';
import { EmployeeDetailView } from '@/features/hr/EmployeeDetailView';

export default function EmployeeDetailPage() {
  const params = useParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  return (
    <RequirePermission anyOf={['hr:read']} fallback={<ForbiddenState />}>
      <EmployeeDetailView id={id} />
    </RequirePermission>
  );
}
