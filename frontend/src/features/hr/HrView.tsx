'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus } from 'lucide-react';
import { useListController } from '@/hooks/useListController';
import { ResourceList } from '@/components/data/ResourceList';
import { PageHeader } from '@/components/layout/PageHeader';
import { RequirePermission } from '@/components/auth/RequirePermission';
import { Button, Select, StatusBadge, Tabs, Card, type Column, type TabItem } from '@/components/ui';
import { hrService, type Employee } from '@/services/hr.service';
import { formatDate } from '@/lib/format';
import { EmployeeFormModal } from './EmployeeFormModal';
import { LeaveTypesPanel } from './LeaveTypesPanel';
import { PayslipsPanel } from './PayslipsPanel';

const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'TRANSFERRED', label: 'Transferred' },
  { value: 'INACTIVE', label: 'Inactive' },
];

const TABS: TabItem[] = [
  { value: 'employees', label: 'Employees' },
  { value: 'leave-types', label: 'Leave types' },
  { value: 'payslips', label: 'Payslips' },
];

function EmployeesTab() {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const c = useListController<Employee>((q) => hrService.listEmployees(q), { sortBy: 'fullName', sortDir: 'asc' });

  const columns: Column<Employee>[] = [
    {
      key: 'fullName',
      header: 'Employee',
      primary: true,
      sortable: true,
      render: (r) => (
        <div className="flex flex-col">
          <span className="font-semibold text-ink">{r.fullName}</span>
          {r.employeeCode && <span className="text-xs text-ink-subtle">{r.employeeCode}</span>}
        </div>
      ),
    },
    { key: 'designation', header: 'Designation', render: (r) => r.designation ?? '—' },
    { key: 'department', header: 'Department', hideOnMobile: true, render: (r) => r.department ?? '—' },
    { key: 'dateOfJoining', header: 'Joined', hideOnMobile: true, render: (r) => formatDate(r.dateOfJoining) },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge value={r.status} /> },
  ];

  return (
    <div className="flex flex-col gap-4">
      <ResourceList
        controller={c}
        columns={columns}
        rowKey={(r) => r.id}
        onRowClick={(r) => router.push(`/hr/${r.id}`)}
        searchPlaceholder="Search employees…"
        emptyTitle="No employees found"
        actions={
          <RequirePermission anyOf={['hr:write']}>
            <Button leftIcon={Plus} onClick={() => setCreating(true)}>
              Add employee
            </Button>
          </RequirePermission>
        }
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
      <EmployeeFormModal open={creating} onClose={() => setCreating(false)} onSaved={() => c.reload()} />
    </div>
  );
}

export function HrView() {
  const [tab, setTab] = useState('employees');
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Human resources" description="Employees, leave and payroll administration." />
      <Tabs tabs={TABS} value={tab} onChange={setTab} aria-label="HR sections" className="border-b border-border pb-2" />
      {tab === 'employees' && <EmployeesTab />}
      {tab === 'leave-types' && (
        <Card padding="md">
          <LeaveTypesPanel />
        </Card>
      )}
      {tab === 'payslips' && <PayslipsPanel />}
    </div>
  );
}
