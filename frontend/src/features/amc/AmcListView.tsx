'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, UserPlus, FileSignature, CalendarClock } from 'lucide-react';
import { useListController } from '@/hooks/useListController';
import { useApiResource } from '@/hooks/useApiResource';
import { ResourceList } from '@/components/data/ResourceList';
import { PageHeader } from '@/components/layout/PageHeader';
import { RequirePermission } from '@/components/auth/RequirePermission';
import { Button, Select, StatusBadge, Dropdown, Card, CardTitle, Badge, type Column } from '@/components/ui';
import { amcService, type AmcContract } from '@/services/amc.service';
import { formatDate, formatMoney } from '@/lib/format';
import { AMC_STATUS_OPTIONS } from './constants';
import { AmcSellModal } from './AmcSellModal';
import { AmcLeadOrderModal } from './AmcLeadOrderModal';

export function AmcListView() {
  const router = useRouter();
  const [selling, setSelling] = useState(false);
  const [leadOrder, setLeadOrder] = useState<'lead' | 'order' | null>(null);
  const c = useListController<AmcContract>((q) => amcService.listContracts(q), {
    sortBy: 'startDate',
    sortDir: 'desc',
    searchable: false,
  });
  const expiring = useApiResource(() => amcService.listExpiring({ days: 30, pageSize: 6 }), []);

  const columns: Column<AmcContract>[] = [
    {
      key: 'contractNo',
      header: 'Contract',
      primary: true,
      render: (r) => (
        <div className="flex flex-col">
          <span className="font-semibold text-ink">{r.contractNo}</span>
          <span className="text-xs text-ink-subtle">{(r.plan ?? r.amcPlan)?.name ?? '—'}</span>
        </div>
      ),
    },
    {
      key: 'customer',
      header: 'Customer',
      render: (r) =>
        r.customer ? (
          <div className="flex flex-col">
            <span className="text-ink">{r.customer.fullName}</span>
            <span className="text-xs text-ink-subtle">{r.customer.customerCode}</span>
          </div>
        ) : (
          '—'
        ),
    },
    { key: 'status', header: 'Contract status', render: (r) => <StatusBadge value={r.status} /> },
    { key: 'paymentStatus', header: 'Payment status', render: (r) => <StatusBadge value={r.paymentStatus} /> },
    {
      key: 'period',
      header: 'Period',
      hideOnMobile: true,
      render: (r) => (
        <span className="text-sm text-ink-muted">
          {r.startDate ? formatDate(r.startDate) : '—'} – {r.endDate ? formatDate(r.endDate) : '—'}
        </span>
      ),
    },
    { key: 'price', header: 'Price', align: 'right', hideOnMobile: true, render: (r) => formatMoney(r.price) },
  ];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="AMC contracts"
        description="Annual maintenance contracts. Contract status and payment status are tracked separately."
        actions={
          <RequirePermission anyOf={['amc:write']}>
            <div className="flex items-center gap-2">
              <Dropdown
                label="Create AMC lead or order"
                align="end"
                items={[
                  { label: 'Create lead', icon: UserPlus, onSelect: () => setLeadOrder('lead') },
                  { label: 'Create order', icon: FileSignature, onSelect: () => setLeadOrder('order') },
                ]}
                trigger={
                  <span className="focus-ring inline-flex h-11 items-center gap-2 rounded-md bg-surface px-4 text-base font-medium text-ink shadow-neu-sm hover:text-primary">
                    Lead / order
                  </span>
                }
              />
              <Button leftIcon={Plus} onClick={() => setSelling(true)}>
                Sell contract
              </Button>
            </div>
          </RequirePermission>
        }
      />

      {(expiring.data?.rows.length ?? 0) > 0 && (
        <Card className="p-5">
          <div className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-warning-ink" />
            <CardTitle className="text-base">Expiring within 30 days</CardTitle>
            <Badge tone="warning">{expiring.data?.meta.total ?? 0}</Badge>
          </div>
          <ul className="mt-3 divide-y divide-line">
            {expiring.data?.rows.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => router.push(`/amc/${r.id}`)}
                  className="flex w-full flex-wrap items-center justify-between gap-2 py-2 text-left text-sm hover:text-primary"
                >
                  <span className="font-mono">{r.contractNo}</span>
                  <span className="flex items-center gap-2 text-ink-muted">
                    <StatusBadge value={r.status} />
                    <span>expires {formatDate(r.endDate)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <ResourceList
        controller={c}
        columns={columns}
        rowKey={(r) => r.id}
        onRowClick={(r) => router.push(`/amc/${r.id}`)}
        searchable={false}
        emptyTitle="No AMC contracts"
        emptyDescription="Sell a contract to get started."
        filters={
          <Select
            aria-label="Filter by contract status"
            options={AMC_STATUS_OPTIONS}
            placeholder="All statuses"
            value={c.filters.status ?? ''}
            onChange={(e) => c.setFilter('status', e.target.value)}
            containerClassName="w-full sm:w-48"
          />
        }
      />

      <AmcSellModal open={selling} onClose={() => setSelling(false)} onSold={(contract) => router.push(`/amc/${contract.id}`)} />
      <AmcLeadOrderModal open={leadOrder !== null} kind={leadOrder ?? 'lead'} onClose={() => setLeadOrder(null)} />
    </div>
  );
}
