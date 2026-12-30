'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus } from 'lucide-react';
import { useListController } from '@/hooks/useListController';
import { ResourceList } from '@/components/data/ResourceList';
import { PageHeader } from '@/components/layout/PageHeader';
import { RequirePermission } from '@/components/auth/RequirePermission';
import { FormModal } from '@/components/forms/FormModal';
import { Button, Select, Input, StatusBadge, type Column } from '@/components/ui';
import { useMutation } from '@/hooks/useMutation';
import { claimsService, type Claim } from '@/services/claims.service';
import { formatMoney, formatDate } from '@/lib/format';
import { CLAIM_STATUS_OPTIONS, MONTH_OPTIONS } from './constants';

export function ClaimsListView() {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [complaintId, setComplaintId] = useState('');

  const c = useListController<Claim>((q) => claimsService.list(q), {
    sortBy: 'createdAt',
    sortDir: 'desc',
    searchable: false,
  });

  const create = useMutation(() => claimsService.createEligible(complaintId.trim()), {
    successMessage: 'Eligible claim created',
    onSuccess: (claim) => {
      setCreating(false);
      setComplaintId('');
      router.push(`/claims/${claim.id}`);
    },
  });

  const columns: Column<Claim>[] = [
    {
      key: 'claimNo',
      header: 'Claim',
      primary: true,
      render: (r) => (
        <div className="flex flex-col">
          <span className="font-semibold text-ink">{r.claimNo ?? '—'}</span>
          <span className="text-xs text-ink-subtle">{r.complaint?.complaintNo ?? r.complaintId.slice(0, 8)}</span>
        </div>
      ),
    },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge value={r.status} /> },
    {
      key: 'appliedPayoutAmount',
      header: 'Payout',
      align: 'right',
      render: (r) => <span className="tabular-nums">{formatMoney(r.appliedPayoutAmount)}</span>,
    },
    {
      key: 'period',
      header: 'Period',
      hideOnMobile: true,
      render: (r) => (r.claimPeriodYear ? `${r.claimPeriodYear}-${String(r.claimPeriodMonth ?? '').padStart(2, '0')}` : '—'),
    },
    {
      key: 'createdAt',
      header: 'Created',
      hideOnMobile: true,
      render: (r) => formatDate(r.createdAt ?? null),
    },
  ];

  const now = new Date();

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Claims"
        description="SSI payout claims raised from verified complaints."
        actions={
          <RequirePermission anyOf={['claim:write']}>
            <Button leftIcon={Plus} onClick={() => setCreating(true)}>
              Create eligible claim
            </Button>
          </RequirePermission>
        }
      />

      <ResourceList
        controller={c}
        columns={columns}
        rowKey={(r) => r.id}
        searchable={false}
        onRowClick={(r) => router.push(`/claims/${r.id}`)}
        emptyTitle="No claims found"
        emptyDescription="Verified complaints become eligible for a claim."
        filters={
          <>
            <Select
              aria-label="Filter by status"
              options={CLAIM_STATUS_OPTIONS}
              placeholder="All statuses"
              value={c.filters.status ?? ''}
              onChange={(e) => c.setFilter('status', e.target.value)}
              containerClassName="w-full sm:w-44"
            />
            <Select
              aria-label="Filter by month"
              options={MONTH_OPTIONS}
              placeholder="Any month"
              value={c.filters.month ?? ''}
              onChange={(e) => c.setFilter('month', e.target.value)}
              containerClassName="w-full sm:w-40"
            />
            <Input
              aria-label="Filter by year"
              type="number"
              placeholder="Year"
              value={c.filters.year ?? ''}
              onChange={(e) => c.setFilter('year', e.target.value)}
              containerClassName="w-full sm:w-28"
            />
          </>
        }
      />

      <FormModal
        open={creating}
        onClose={() => setCreating(false)}
        title="Create eligible claim"
        description="Raise a claim for a verified complaint. One claim per complaint."
        onSubmit={(e) => {
          e.preventDefault();
          if (complaintId.trim()) void create.run();
        }}
        submitLabel="Create"
        submitting={create.loading}
        error={create.error}
      >
        <Input
          label="Complaint ID"
          required
          value={complaintId}
          onChange={(e) => setComplaintId(e.target.value)}
          error={create.error?.fieldErrors?.complaintId}
          hint="The complaint must be Verified to be claim-eligible. Open a complaint to copy its id."
        />
        <p className="text-xs text-ink-subtle">Reference period defaults to the server&apos;s current cycle ({now.getFullYear()}).</p>
      </FormModal>
    </div>
  );
}
