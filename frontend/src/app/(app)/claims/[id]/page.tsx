'use client';

import { useParams } from 'next/navigation';
import { RequirePermission } from '@/components/auth/RequirePermission';
import { ForbiddenState } from '@/components/ui';
import { ClaimDetailView } from '@/features/claims/ClaimDetailView';

export default function ClaimDetailPage() {
  const params = useParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  return (
    <RequirePermission anyOf={['claim:read', 'finance:read']} fallback={<ForbiddenState />}>
      <ClaimDetailView id={id} />
    </RequirePermission>
  );
}
