'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useApiResource } from '@/hooks/useApiResource';
import { useMutation } from '@/hooks/useMutation';
import { FormModal } from '@/components/forms/FormModal';
import { RequirePermission } from '@/components/auth/RequirePermission';
import { UnavailableNotice } from '@/components/common/UnavailableNotice';
import {
  Card,
  Button,
  Input,
  DataTable,
  LoadingState,
  ErrorState,
  EmptyState,
  type Column,
} from '@/components/ui';
import { hrService, type Payslip } from '@/services/hr.service';
import { formatMoney } from '@/lib/format';

function PayslipsInner() {
  const [year, setYear] = useState('');
  const [month, setMonth] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [creating, setCreating] = useState(false);

  const params = {
    year: year ? Number(year) : undefined,
    month: month ? Number(month) : undefined,
    employeeId: employeeId || undefined,
  };
  const res = useApiResource(() => hrService.listPayslips(params), [year, month, employeeId, reloadKey]);
  const rows = res.data ?? [];

  const columns: Column<Payslip>[] = [
    {
      key: 'employee',
      header: 'Employee',
      primary: true,
      render: (r) => (
        <div className="flex flex-col">
          <span className="font-medium text-ink">{r.employee?.fullName ?? r.employeeId}</span>
          {r.employee?.employeeCode && <span className="text-xs text-ink-subtle">{r.employee.employeeCode}</span>}
        </div>
      ),
    },
    { key: 'period', header: 'Period', render: (r) => `${String(r.month).padStart(2, '0')}/${r.year}` },
    { key: 'grossAmount', header: 'Gross', align: 'right', render: (r) => formatMoney(r.grossAmount) },
    { key: 'deductionAmount', header: 'Deductions', align: 'right', hideOnMobile: true, render: (r) => formatMoney(r.deductionAmount) },
    { key: 'netAmount', header: 'Net', align: 'right', render: (r) => formatMoney(r.netAmount) },
  ];

  // create
  const [cEmp, setCEmp] = useState('');
  const [cYear, setCYear] = useState('');
  const [cMonth, setCMonth] = useState('');
  const [cGross, setCGross] = useState('');
  const [cDed, setCDed] = useState('');
  const create = useMutation(
    () =>
      hrService.createPayslip({
        employeeId: cEmp,
        year: Number(cYear),
        month: Number(cMonth),
        grossAmount: cGross,
        deductionAmount: cDed || undefined,
      }),
    {
      successMessage: 'Payslip created',
      onSuccess: () => {
        setCreating(false);
        setCEmp('');
        setCYear('');
        setCMonth('');
        setCGross('');
        setCDed('');
        setReloadKey((k) => k + 1);
      },
    },
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-wrap items-end gap-2">
          <Input label="Year" type="number" value={year} onChange={(e) => setYear(e.target.value)} containerClassName="w-28" />
          <Input label="Month" type="number" min={1} max={12} value={month} onChange={(e) => setMonth(e.target.value)} containerClassName="w-28" />
          <Input label="Employee ID" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} containerClassName="w-full sm:w-56" />
        </div>
        <RequirePermission anyOf={['hr:salary:write']}>
          <Button size="sm" leftIcon={Plus} onClick={() => setCreating(true)}>
            Generate payslip
          </Button>
        </RequirePermission>
      </div>

      <Card padding="sm">
        <p className="mb-2 text-xs text-ink-subtle">Payroll data is sensitive and shown only to authorized roles.</p>
        {res.loading && rows.length === 0 ? (
          <LoadingState label="Loading payslips…" />
        ) : res.error ? (
          res.error.isForbidden ? (
            <EmptyState title="Not permitted" description="Your account can't view payroll data." />
          ) : (
            <ErrorState onRetry={res.reload} />
          )
        ) : (
          <DataTable columns={columns} data={rows} rowKey={(r) => r.id} emptyTitle="No payslips for this filter" />
        )}
      </Card>

      <FormModal
        open={creating}
        onClose={() => setCreating(false)}
        title="Generate payslip"
        onSubmit={(e) => {
          e.preventDefault();
          void create.run();
        }}
        submitLabel="Generate"
        submitting={create.loading}
        error={create.error}
      >
        <Input label="Employee ID" required value={cEmp} onChange={(e) => setCEmp(e.target.value)} error={create.error?.fieldErrors?.employeeId} />
        <div className="grid grid-cols-2 gap-4">
          <Input label="Year" type="number" required value={cYear} onChange={(e) => setCYear(e.target.value)} error={create.error?.fieldErrors?.year} />
          <Input label="Month" type="number" min={1} max={12} required value={cMonth} onChange={(e) => setCMonth(e.target.value)} error={create.error?.fieldErrors?.month} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Input label="Gross amount" required value={cGross} onChange={(e) => setCGross(e.target.value)} error={create.error?.fieldErrors?.grossAmount} />
          <Input label="Deductions" value={cDed} onChange={(e) => setCDed(e.target.value)} error={create.error?.fieldErrors?.deductionAmount} />
        </div>
      </FormModal>
    </div>
  );
}

export function PayslipsPanel() {
  return (
    <RequirePermission
      anyOf={['hr:salary:read']}
      fallback={
        <UnavailableNotice
          title="Restricted — payroll"
          description="Payslips contain sensitive compensation data and require the hr:salary:read permission."
        />
      }
    >
      <PayslipsInner />
    </RequirePermission>
  );
}
