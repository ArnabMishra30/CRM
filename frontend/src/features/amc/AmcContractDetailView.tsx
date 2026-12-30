'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { useApiResource } from '@/hooks/useApiResource';
import { useAuth } from '@/hooks/useAuth';
import { DetailShell } from '@/components/layout/DetailShell';
import { DescriptionList } from '@/components/common/DescriptionList';
import { DocumentButton } from '@/components/common/DocumentButton';
import {
  Card,
  CardTitle,
  CardDescription,
  StatusBadge,
  Badge,
  LoadingState,
  ErrorState,
  EmptyState,
  type TabItem,
} from '@/components/ui';
import { amcService } from '@/services/amc.service';
import { formatDate, formatMoney } from '@/lib/format';
import { AmcContractActions } from './AmcContractActions';

const TABS: TabItem[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'products', label: 'Products' },
  { value: 'plans', label: 'Plans' },
];

export function AmcContractDetailView({ id }: { id: string }) {
  const { can } = useAuth();
  const [tab, setTab] = useState('overview');
  const [reloadKey, setReloadKey] = useState(0);

  const detail = useApiResource(() => amcService.getContract(id), [id, reloadKey]);
  const plans = useApiResource(() => amcService.plans(), []);

  if (detail.loading && !detail.data) return <LoadingState label="Loading contract…" />;
  if (detail.error || !detail.data) return <ErrorState onRetry={detail.reload} />;

  const c = detail.data;
  const plan = c.plan ?? c.amcPlan ?? null;
  const products = c.products ?? [];

  return (
    <DetailShell
      breadcrumbs={[{ label: 'AMC', href: '/amc' }, { label: c.contractNo }]}
      title={c.contractNo}
      subtitle={c.customer ? `${c.customer.fullName} · ${c.customer.customerCode}` : undefined}
      backHref="/amc"
      badges={
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge value={c.status} />
          <Badge tone="neutral">Payment: {c.paymentStatus}</Badge>
        </div>
      }
      actions={
        <div className="flex flex-wrap items-center gap-2">
          {(c.status === 'ACTIVE' || c.status === 'EXPIRING') && <DocumentButton type="amc-certificate" id={c.id} label="Certificate" filename={`${c.contractNo}.pdf`} />}
          {can('amc:write') && c.status !== 'CANCELLED' && <AmcContractActions contract={c} onChanged={() => setReloadKey((k) => k + 1)} />}
        </div>
      }
      tabs={TABS}
      activeTab={tab}
      onTabChange={setTab}
    >
      {tab === 'overview' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <div className="mb-4 flex items-center justify-between gap-3">
              <CardTitle>Contract</CardTitle>
              {c.customer && (
                <Link
                  href={`/customers/${c.customer.id}`}
                  className="focus-ring inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-primary hover:underline"
                >
                  Open customer <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                </Link>
              )}
            </div>
            <DescriptionList
              items={[
                { label: 'Contract number', value: c.contractNo },
                { label: 'Plan', value: plan?.name ?? '—' },
                { label: 'Customer', value: c.customer?.fullName ?? '—' },
                { label: 'Price', value: formatMoney(c.price) },
                { label: 'Start date', value: c.startDate ? formatDate(c.startDate) : '—' },
                { label: 'End date', value: c.endDate ? formatDate(c.endDate) : '—' },
              ]}
            />
          </Card>
          <Card>
            <CardTitle className="mb-4">Status</CardTitle>
            <div className="flex flex-col gap-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-ink-subtle">Contract status</p>
                <div className="mt-1.5"><StatusBadge value={c.status} /></div>
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-ink-subtle">Payment status</p>
                <div className="mt-1.5"><StatusBadge value={c.paymentStatus} /></div>
                <p className="mt-2 text-xs text-ink-subtle">Payment status is tracked independently of the contract lifecycle.</p>
              </div>
            </div>
          </Card>
        </div>
      )}

      {tab === 'products' && (
        <div className="flex flex-col gap-3">
          {products.length === 0 ? (
            <Card><EmptyState title="No products covered" description="This contract has no linked products." /></Card>
          ) : (
            products.map((p) => (
              <Card key={p.id}>
                <DescriptionList
                  items={[
                    { label: 'Product model', value: p.productModelId ?? '—' },
                    { label: 'Serial number', value: p.serialNumber ?? '—' },
                    { label: 'Coverage note', value: p.coverageNote ?? '—', span: true },
                  ]}
                />
              </Card>
            ))
          )}
        </div>
      )}

      {tab === 'plans' && (
        <Card>
          <div className="mb-4">
            <CardTitle>Available AMC plans</CardTitle>
            <CardDescription>Reference list of plans from the catalogue.</CardDescription>
          </div>
          {plans.loading && !plans.data ? (
            <LoadingState label="Loading plans…" />
          ) : plans.error ? (
            <ErrorState onRetry={plans.reload} />
          ) : (plans.data ?? []).length === 0 ? (
            <EmptyState title="No plans configured" />
          ) : (
            <ul className="divide-y divide-border">
              {(plans.data ?? []).map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="font-medium text-ink">{p.name}</p>
                    <p className="text-xs text-ink-subtle">
                      {[p.code, p.durationMonths ? `${p.durationMonths} months` : null].filter(Boolean).join(' · ') || '—'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {p.isActive === false && <Badge tone="neutral">Inactive</Badge>}
                    <span className="font-semibold tabular-nums text-ink">{formatMoney(p.price)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </DetailShell>
  );
}
