'use client';

import { useParams } from 'next/navigation';
import { RequirePermission } from '@/components/auth/RequirePermission';
import { ForbiddenState } from '@/components/ui';
import { PurchaseOrderDetailView } from '@/features/purchase-orders/PurchaseOrderDetailView';

export default function PurchaseOrderDetailPage() {
  const params = useParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  return (
    <RequirePermission anyOf={['inventory:read']} fallback={<ForbiddenState />}>
      <PurchaseOrderDetailView id={id} />
    </RequirePermission>
  );
}
