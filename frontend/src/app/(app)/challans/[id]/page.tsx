'use client';

import { useParams } from 'next/navigation';
import { RequirePermission } from '@/components/auth/RequirePermission';
import { ForbiddenState } from '@/components/ui';
import { ChallanDetailView } from '@/features/challans/ChallanDetailView';

export default function ChallanDetailPage() {
  const params = useParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  return (
    <RequirePermission anyOf={['inventory:read']} fallback={<ForbiddenState />}>
      <ChallanDetailView id={id} />
    </RequirePermission>
  );
}
