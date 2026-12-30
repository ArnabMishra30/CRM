'use client';

import { useParams } from 'next/navigation';
import { RequirePermission } from '@/components/auth/RequirePermission';
import { ForbiddenState } from '@/components/ui';
import { TechnicianDetailView } from '@/features/technicians/TechnicianDetailView';

export default function TechnicianDetailPage() {
  const params = useParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  return (
    <RequirePermission anyOf={['technician:read']} fallback={<ForbiddenState />}>
      <TechnicianDetailView id={id} />
    </RequirePermission>
  );
}
