'use client';

import { useParams } from 'next/navigation';
import { RequirePermission } from '@/components/auth/RequirePermission';
import { ForbiddenState } from '@/components/ui';
import { CustomerDetailView } from '@/features/customers/CustomerDetailView';

export default function CustomerDetailPage() {
  const params = useParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  return (
    <RequirePermission anyOf={['customer:read']} fallback={<ForbiddenState />}>
      <CustomerDetailView id={id} />
    </RequirePermission>
  );
}
