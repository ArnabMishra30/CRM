'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus } from 'lucide-react';
import { useListController } from '@/hooks/useListController';
import { ResourceList } from '@/components/data/ResourceList';
import { PageHeader } from '@/components/layout/PageHeader';
import { RequirePermission } from '@/components/auth/RequirePermission';
import { Button, Select, StatusBadge, type Column } from '@/components/ui';
import { customersService, type Customer } from '@/services/customers.service';
import { formatDate } from '@/lib/format';
import { CustomerFormModal } from './CustomerFormModal';

const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'PROVISIONAL', label: 'Provisional' },
  { value: 'INACTIVE', label: 'Inactive' },
  { value: 'MERGED', label: 'Merged' },
];

export function CustomersListView() {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const c = useListController<Customer>((q) => customersService.list(q), { sortBy: 'createdAt', sortDir: 'desc' });

  const columns: Column<Customer>[] = [
    {
      key: 'fullName',
      header: 'Customer',
      primary: true,
      sortable: true,
      render: (r) => (
        <div className="flex flex-col">
          <span className="font-semibold text-ink">{r.fullName}</span>
          <span className="text-xs text-ink-subtle">{r.customerCode}</span>
        </div>
      ),
    },
    { key: 'primaryPhone', header: 'Phone', render: (r) => r.primaryPhone ?? '—' },
    { key: 'email', header: 'Email', hideOnMobile: true, render: (r) => r.email ?? '—' },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge value={r.status} /> },
    { key: 'createdAt', header: 'Registered', sortable: true, hideOnMobile: true, render: (r) => formatDate(r.createdAt) },
  ];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Customers"
        description="Registered customers across your scope."
        actions={
          <RequirePermission anyOf={['customer:write']}>
            <Button leftIcon={Plus} onClick={() => setCreating(true)}>
              Register customer
            </Button>
          </RequirePermission>
        }
      />
      <ResourceList
        controller={c}
        columns={columns}
        rowKey={(r) => r.id}
        onRowClick={(r) => router.push(`/customers/${r.id}`)}
        searchPlaceholder="Search by name, phone, code…"
        emptyTitle="No customers found"
        filters={
          <Select
            aria-label="Filter by status"
            options={STATUS_OPTIONS}
            placeholder="All statuses"
            value={c.filters.status ?? ''}
            onChange={(e) => c.setFilter('status', e.target.value)}
            containerClassName="w-full sm:w-44"
          />
        }
      />
      <CustomerFormModal
        open={creating}
        onClose={() => setCreating(false)}
        onSaved={(cust) => router.push(`/customers/${cust.id}`)}
      />
    </div>
  );
}
