'use client';

import { useParams } from 'next/navigation';
import { RequirePermission } from '@/components/auth/RequirePermission';
import { ForbiddenState } from '@/components/ui';
import { AmcContractDetailView } from '@/features/amc/AmcContractDetailView';

export default function AmcContractDetailPage() {
  const params = useParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  return (
    <RequirePermission anyOf={['amc:read']} fallback={<ForbiddenState />}>
      <AmcContractDetailView id={id} />
    </RequirePermission>
  );
}
