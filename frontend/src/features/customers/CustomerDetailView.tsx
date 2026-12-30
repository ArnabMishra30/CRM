'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Pencil, GitMerge } from 'lucide-react';
import { useApiResource } from '@/hooks/useApiResource';
import { useAuth } from '@/hooks/useAuth';
import { DetailShell } from '@/components/layout/DetailShell';
import { DescriptionList } from '@/components/common/DescriptionList';
import {
  Card,
  CardTitle,
  Button,
  StatusBadge,
  LoadingState,
  ErrorState,
  EmptyState,
  type TabItem,
} from '@/components/ui';
import { customersService } from '@/services/customers.service';
import { complaintsService } from '@/services/complaints.service';
import { formatDate, formatDateTime } from '@/lib/format';
import { CustomerFormModal } from './CustomerFormModal';
import { CustomerMergeModal } from './CustomerMergeModal';

export function CustomerDetailView({ id }: { id: string }) {
  const router = useRouter();
  const { can } = useAuth();
  const [tab, setTab] = useState('overview');
  const [reloadKey, setReloadKey] = useState(0);
  const [editing, setEditing] = useState(false);
  const [merging, setMerging] = useState(false);

  const detail = useApiResource(() => customersService.get(id), [id, reloadKey]);
  const complaints = useApiResource(
    () => complaintsService.list({ customerId: id, pageSize: 50, sortBy: 'createdAt', sortDir: 'desc' }),
    [id, reloadKey],
  );

  if (detail.loading && !detail.data) return <LoadingState label="Loading customer…" />;
  if (detail.error || !detail.data) return <ErrorState onRetry={detail.reload} />;

  const c = detail.data;
  const addresses = c.addresses ?? [];
  const contacts = c.contacts ?? [];
  const products = c.products ?? c.customerProducts ?? [];
  const complaintRows = complaints.data?.rows ?? [];

  const tabs: TabItem[] = [
    { value: 'overview', label: 'Overview' },
    { value: 'addresses', label: 'Addresses', count: addresses.length },
    { value: 'contacts', label: 'Contacts', count: contacts.length },
    { value: 'products', label: 'Products', count: products.length },
    { value: 'complaints', label: 'Complaints', count: complaintRows.length },
  ];

  const reload = () => setReloadKey((k) => k + 1);

  return (
    <DetailShell
      breadcrumbs={[{ label: 'Customers', href: '/customers' }, { label: c.fullName }]}
      title={c.fullName}
      subtitle={c.customerCode}
      backHref="/customers"
      badges={<StatusBadge value={c.status} />}
      actions={
        <div className="flex items-center gap-2">
          {can('customer:merge') && c.status !== 'MERGED' && (
            <Button variant="secondary" leftIcon={GitMerge} onClick={() => setMerging(true)}>
              Merge
            </Button>
          )}
          {can('customer:write') && c.status !== 'MERGED' && (
            <Button variant="secondary" leftIcon={Pencil} onClick={() => setEditing(true)}>
              Edit
            </Button>
          )}
        </div>
      }
      tabs={tabs}
      activeTab={tab}
      onTabChange={setTab}
    >
      {tab === 'overview' && (
        <Card>
          <CardTitle className="mb-4">Contact information</CardTitle>
          <DescriptionList
            items={[
              { label: 'Full name', value: c.fullName },
              { label: 'Customer code', value: c.customerCode },
              { label: 'Primary phone', value: c.primaryPhone },
              { label: 'Alternate phone', value: c.altPhone ?? '—' },
              { label: 'Email', value: c.email ?? '—' },
              { label: 'Status', value: <StatusBadge value={c.status} /> },
              { label: 'Registered', value: formatDate(c.createdAt) },
              { label: 'Notes', value: c.notes ?? '—', span: true },
            ]}
          />
        </Card>
      )}

      {tab === 'addresses' && (
        <div className="flex flex-col gap-3">
          {addresses.length === 0 ? (
            <Card><EmptyState title="No addresses on file" /></Card>
          ) : (
            addresses.map((a) => (
              <Card key={a.id}>
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  {a.label && <span className="font-medium text-ink">{a.label}</span>}
                  {a.isPrimary && <StatusBadge value="PRIMARY" />}
                  {a.isServiceLocation && <StatusBadge value="SERVICE" />}
                </div>
                <p className="text-base text-ink">
                  {[a.line1, a.line2, a.city, a.state, a.pincode, a.country].filter(Boolean).join(', ')}
                </p>
              </Card>
            ))
          )}
        </div>
      )}

      {tab === 'contacts' && (
        <div className="flex flex-col gap-3">
          {contacts.length === 0 ? (
            <Card><EmptyState title="No additional contacts" /></Card>
          ) : (
            contacts.map((ct) => (
              <Card key={ct.id}>
                <DescriptionList
                  items={[
                    { label: 'Name', value: ct.name ?? '—' },
                    { label: 'Relation', value: ct.relation ?? '—' },
                    { label: 'Phone', value: ct.phone ?? '—' },
                    { label: 'Email', value: ct.email ?? '—' },
                  ]}
                />
              </Card>
            ))
          )}
        </div>
      )}

      {tab === 'products' && (
        <div className="flex flex-col gap-3">
          {products.length === 0 ? (
            <Card><EmptyState title="No products registered" /></Card>
          ) : (
            products.map((p) => (
              <Card key={p.id}>
                <DescriptionList
                  items={[
                    { label: 'Model', value: p.productModel?.name ?? p.productModel?.modelCode ?? p.productModel?.code ?? '—' },
                    { label: 'Serial number', value: p.serialNumber ?? '—' },
                    { label: 'Purchased', value: p.purchaseDate ? formatDate(p.purchaseDate) : '—' },
                    { label: 'Warranty ends', value: p.warrantyEnd ? formatDate(p.warrantyEnd) : '—' },
                  ]}
                />
              </Card>
            ))
          )}
        </div>
      )}

      {tab === 'complaints' && (
        <Card padding="none" className="overflow-hidden">
          {complaints.loading && complaintRows.length === 0 ? (
            <LoadingState label="Loading complaints…" />
          ) : complaints.error ? (
            <ErrorState onRetry={complaints.reload} />
          ) : complaintRows.length === 0 ? (
            <EmptyState title="No complaints for this customer" />
          ) : (
            <ul className="divide-y divide-border">
              {complaintRows.map((cp) => (
                <li key={cp.id}>
                  <button
                    type="button"
                    onClick={() => router.push(`/complaints/${cp.id}`)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-surface-sunken/60"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-ink">{cp.complaintNo}</p>
                      <p className="text-xs text-ink-subtle">{formatDateTime(cp.createdAt)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge value={cp.priority} kind="priority" size="sm" />
                      <StatusBadge value={cp.status} size="sm" />
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      <CustomerFormModal open={editing} onClose={() => setEditing(false)} customer={c} onSaved={reload} />
      <CustomerMergeModal open={merging} onClose={() => setMerging(false)} survivor={c} onMerged={reload} />
    </DetailShell>
  );
}
