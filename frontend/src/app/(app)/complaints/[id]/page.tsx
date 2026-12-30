'use client';

import { useParams } from 'next/navigation';
import { RequirePermission } from '@/components/auth/RequirePermission';
import { ForbiddenState } from '@/components/ui';
import { ComplaintDetailView } from '@/features/complaints/ComplaintDetailView';

export default function ComplaintDetailPage() {
  const params = useParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  return (
    <RequirePermission anyOf={['complaint:read']} fallback={<ForbiddenState />}>
      <ComplaintDetailView id={id} />
    </RequirePermission>
  );
}
