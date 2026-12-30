'use client';

import { useCallback } from 'react';
import { useApiResource } from '@/hooks/useApiResource';
import { complaintsService, type ComplaintListParams } from '@/services/complaints.service';
import { WidgetCard } from './WidgetCard';
import { ComplaintsTable } from './ComplaintsTable';

export interface RecentComplaintsWidgetProps {
  title?: string;
  description?: string;
  params?: ComplaintListParams;
  showBranch?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  action?: React.ReactNode;
}

/** Self-fetching recent-complaints panel (scope-filtered server-side). */
export function RecentComplaintsWidget({
  title = 'Recent complaints',
  description,
  params,
  showBranch,
  emptyTitle,
  emptyDescription,
  action,
}: RecentComplaintsWidgetProps) {
  const key = JSON.stringify(params ?? {});
  const fetcher = useCallback(
    () => complaintsService.list({ page: 1, pageSize: 8, sortBy: 'createdAt', sortDir: 'desc', ...params }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );
  const { data, loading, error, reload } = useApiResource(fetcher, [key]);

  return (
    <WidgetCard title={title} description={description} action={action} minHeight={false}>
      <ComplaintsTable
        data={data?.rows ?? []}
        loading={loading}
        error={error}
        onRetry={reload}
        showBranch={showBranch}
        emptyTitle={emptyTitle}
        emptyDescription={emptyDescription}
      />
    </WidgetCard>
  );
}
