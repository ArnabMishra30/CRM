'use client';

import { RequirePermission } from '@/components/auth/RequirePermission';
import { ForbiddenState } from '@/components/ui';
import { TrackingView } from '@/features/fieldservice/TrackingView';

export default function TrackingPage() {
  return (
    <RequirePermission anyOf={['complaint:read']} fallback={<ForbiddenState />}>
      <TrackingView />
    </RequirePermission>
  );
}
