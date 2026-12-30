'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus } from 'lucide-react';
import { useListController } from '@/hooks/useListController';
import { ResourceList } from '@/components/data/ResourceList';
import { PageHeader } from '@/components/layout/PageHeader';
import { RequirePermission } from '@/components/auth/RequirePermission';
import { Button, Select, StatusBadge, type Column } from '@/components/ui';
import { techniciansService, type Technician } from '@/services/technicians.service';
import { TechnicianCreateModal } from './TechnicianCreateModal';

const STANDING_OPTIONS = [
  { value: 'GOOD', label: 'Good' },
  { value: 'WATCH', label: 'Watch' },
  { value: 'BLOCKED', label: 'Blocked' },
];

export function TechniciansListView() {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const c = useListController<Technician>((q) => techniciansService.list(q), { searchable: false });

  const columns: Column<Technician>[] = [
    {
      key: 'name',
      header: 'Technician',
      primary: true,
      render: (r) => (
        <div className="flex flex-col">
          <span className="font-semibold text-ink">{r.user?.fullName ?? '—'}</span>
          <span className="text-xs text-ink-subtle">{r.code ?? r.id.slice(0, 8)}</span>
        </div>
      ),
    },
    { key: 'email', header: 'Email', hideOnMobile: true, render: (r) => r.user?.email ?? '—' },
    { key: 'branch', header: 'Branch', render: (r) => r.branch?.name ?? '—' },
    { key: 'standing', header: 'Standing', render: (r) => <StatusBadge value={r.standing} /> },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge value={r.status} /> },
  ];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Technicians"
        description="Field technicians across your scope, with standing and status."
        actions={
          <RequirePermission anyOf={['technician:write', 'technician:manage']}>
            <Button leftIcon={Plus} onClick={() => setCreating(true)}>
              Add technician
            </Button>
          </RequirePermission>
        }
      />
      <ResourceList
        controller={c}
        columns={columns}
        rowKey={(r) => r.id}
        onRowClick={(r) => router.push(`/technicians/${r.id}`)}
        searchable={false}
        emptyTitle="No technicians found"
        emptyDescription="Add a technician, or adjust the filters."
        filters={
          <Select
            aria-label="Filter by standing"
            options={STANDING_OPTIONS}
            placeholder="All standings"
            value={c.filters.standing ?? ''}
            onChange={(e) => c.setFilter('standing', e.target.value)}
            containerClassName="w-full sm:w-44"
          />
        }
      />
      <TechnicianCreateModal
        open={creating}
        onClose={() => setCreating(false)}
        onSaved={(t) => router.push(`/technicians/${t.id}`)}
      />
    </div>
  );
}
