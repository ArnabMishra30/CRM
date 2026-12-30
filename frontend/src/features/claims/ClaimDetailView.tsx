'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { useApiResource } from '@/hooks/useApiResource';
import { DetailShell } from '@/components/layout/DetailShell';
import { DescriptionList } from '@/components/common/DescriptionList';
import { DocumentButton } from '@/components/common/DocumentButton';
import { Timeline, type TimelineEntry } from '@/components/common/Timeline';
import { Card, CardTitle, StatusBadge, LoadingState, ErrorState, type TabItem } from '@/components/ui';
import { claimsService } from '@/services/claims.service';
import { formatMoney, formatDateTime, humanizeEnum } from '@/lib/format';
import { ClaimActionBar } from './ClaimActionBar';

const TABS: TabItem[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'history', label: 'Status history' },
];

export function ClaimDetailView({ id }: { id: string }) {
  const [tab, setTab] = useState('overview');
  const [reloadKey, setReloadKey] = useState(0);
  const onChanged = () => setReloadKey((k) => k + 1);

  const detail = useApiResource(() => claimsService.get(id), [id, reloadKey]);

  if (detail.loading && !detail.data) return <LoadingState label="Loading claim…" />;
  if (detail.error || !detail.data) return <ErrorState onRetry={detail.reload} />;

  const c = detail.data;
  const period = c.claimPeriodYear ? `${c.claimPeriodYear}-${String(c.claimPeriodMonth ?? '').padStart(2, '0')}` : '—';

  return (
    <DetailShell
      breadcrumbs={[{ label: 'Claims', href: '/claims' }, { label: c.claimNo ?? 'Claim' }]}
      title={c.claimNo ?? 'Claim'}
      subtitle={c.complaint?.complaintNo ? `Complaint ${c.complaint.complaintNo}` : undefined}
      backHref="/claims"
      badges={<StatusBadge value={c.status} />}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <DocumentButton type="claim-summary" id={c.id} label="Claim summary" />
          <ClaimActionBar claim={c} onChanged={onChanged} />
        </div>
      }
      tabs={TABS}
      activeTab={tab}
      onTabChange={setTab}
    >
      {tab === 'overview' && (
        <Card>
          <div className="mb-4 flex items-center justify-between gap-3">
            <CardTitle>Claim</CardTitle>
            {c.complaintId && (
              <Link
                href={`/complaints/${c.complaintId}`}
                className="focus-ring inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-primary hover:underline"
              >
                Open complaint <ExternalLink className="h-3.5 w-3.5" aria-hidden />
              </Link>
            )}
          </div>
          <DescriptionList
            items={[
              { label: 'Claim number', value: c.claimNo ?? '—' },
              { label: 'Status', value: <StatusBadge value={c.status} /> },
              { label: 'Period', value: period },
              { label: 'Applied payout', value: formatMoney(c.appliedPayoutAmount) },
              { label: 'Resubmissions', value: c.resubmitCount ?? 0 },
              { label: 'Submitted', value: c.submittedAt ? formatDateTime(c.submittedAt) : '—' },
              { label: 'Proforma invoice', value: c.proformaInvoiceId ?? '—' },
              { label: 'Created', value: c.createdAt ? formatDateTime(c.createdAt) : '—' },
            ]}
          />
        </Card>
      )}

      {tab === 'history' && (
        <Card>
          <CardTitle className="mb-4">Status history</CardTitle>
          <Timeline
            entries={(c.statusHistory ?? []).map<TimelineEntry>((h) => ({
              title: `${h.fromStatus ? `${humanizeEnum(h.fromStatus)} → ` : ''}${humanizeEnum(h.toStatus)}`,
              time: formatDateTime(h.changedAt),
              description: h.note ?? undefined,
              tone: 'primary',
            }))}
            emptyLabel="No status changes recorded"
          />
        </Card>
      )}
    </DetailShell>
  );
}
