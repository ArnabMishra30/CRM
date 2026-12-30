'use client';

import { useParams } from 'next/navigation';
import { RequirePermission } from '@/components/auth/RequirePermission';
import { ForbiddenState } from '@/components/ui';
import { JobDetailView } from '@/features/jobs/JobDetailView';

export default function JobDetailPage() {
  const params = useParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  return (
    <RequirePermission anyOf={['complaint:work']} fallback={<ForbiddenState />}>
      <JobDetailView id={id} />
    </RequirePermission>
  );
}
