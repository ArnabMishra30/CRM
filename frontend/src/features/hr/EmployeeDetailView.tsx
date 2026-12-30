'use client';

import { useState } from 'react';
import { Plus, Check, X, Pencil } from 'lucide-react';
import { useApiResource } from '@/hooks/useApiResource';
import { useMutation } from '@/hooks/useMutation';
import { useAuth } from '@/hooks/useAuth';
import { DetailShell } from '@/components/layout/DetailShell';
import { DescriptionList } from '@/components/common/DescriptionList';
import { FormModal } from '@/components/forms/FormModal';
import { RequirePermission } from '@/components/auth/RequirePermission';
import {
  Card,
  CardTitle,
  Button,
  Input,
  Textarea,
  Select,
  StatusBadge,
  Badge,
  LoadingState,
  ErrorState,
  EmptyState,
  ForbiddenState,
  type TabItem,
} from '@/components/ui';
import { hrService } from '@/services/hr.service';
import { formatDate } from '@/lib/format';
import { EmployeeFormModal } from './EmployeeFormModal';

const TABS: TabItem[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'leave', label: 'Leave' },
  { value: 'salary', label: 'Salary' },
];

export function EmployeeDetailView({ id }: { id: string }) {
  const { can } = useAuth();
  const [tab, setTab] = useState('overview');
  const [reloadKey, setReloadKey] = useState(0);
  const [editing, setEditing] = useState(false);
  const reload = () => setReloadKey((k) => k + 1);

  const detail = useApiResource(() => hrService.getEmployee(id), [id, reloadKey]);

  if (detail.loading && !detail.data) return <LoadingState label="Loading employee…" />;
  if (detail.error || !detail.data)
    return detail.error?.isForbidden ? <ForbiddenState /> : <ErrorState onRetry={detail.reload} />;

  const e = detail.data;

  return (
    <DetailShell
      breadcrumbs={[{ label: 'HR', href: '/hr' }, { label: e.fullName }]}
      title={e.fullName}
      subtitle={e.employeeCode ?? undefined}
      backHref="/hr"
      badges={<StatusBadge value={e.status} />}
      actions={
        can('hr:write') ? (
          <Button variant="secondary" leftIcon={Pencil} onClick={() => setEditing(true)}>
            Edit
          </Button>
        ) : undefined
      }
      tabs={TABS}
      activeTab={tab}
      onTabChange={setTab}
    >
      {tab === 'overview' && (
        <Card>
          <CardTitle className="mb-4">Employee details</CardTitle>
          <DescriptionList
            items={[
              { label: 'Full name', value: e.fullName },
              { label: 'Employee code', value: e.employeeCode ?? '—' },
              { label: 'Designation', value: e.designation ?? '—' },
              { label: 'Department', value: e.department ?? '—' },
              { label: 'Date of joining', value: formatDate(e.dateOfJoining) },
              { label: 'Status', value: <StatusBadge value={e.status} /> },
            ]}
          />
        </Card>
      )}

      {tab === 'leave' && <LeaveTab employeeId={id} canManage={can('hr:write')} />}

      {tab === 'salary' && (
        <RequirePermission anyOf={['hr:salary:read']} fallback={<ForbiddenState title="Salary is restricted" description="You need the hr:salary:read permission to view compensation." />}>
          <SalaryTab employeeId={id} canWrite={can('hr:salary:write')} />
        </RequirePermission>
      )}

      <EmployeeFormModal open={editing} onClose={() => setEditing(false)} employee={e} onSaved={reload} />
    </DetailShell>
  );
}

function LeaveTab({ employeeId, canManage }: { employeeId: string; canManage: boolean }) {
  const [reloadKey, setReloadKey] = useState(0);
  const [applying, setApplying] = useState(false);
  const reload = () => setReloadKey((k) => k + 1);

  const res = useApiResource(() => hrService.listLeave(employeeId), [employeeId, reloadKey]);
  const types = useApiResource(() => hrService.leaveTypes(), []);
  const rows = res.data ?? [];

  const decide = useMutation(
    (leaveRequestId: string, decision: 'APPROVE' | 'REJECT') => hrService.decideLeave(leaveRequestId, { decision }),
    { successMessage: 'Leave updated', onSuccess: reload },
  );

  const [leaveTypeId, setLeaveTypeId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [reason, setReason] = useState('');
  const apply = useMutation(
    () => hrService.applyLeave(employeeId, { leaveTypeId, fromDate, toDate, reason: reason || undefined }),
    {
      successMessage: 'Leave applied',
      onSuccess: () => {
        setApplying(false);
        setLeaveTypeId('');
        setFromDate('');
        setToDate('');
        setReason('');
        reload();
      },
    },
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-md font-semibold text-ink">Leave requests</h2>
        {canManage && (
          <Button size="sm" leftIcon={Plus} onClick={() => setApplying(true)}>
            Apply leave
          </Button>
        )}
      </div>

      {res.loading && rows.length === 0 ? (
        <LoadingState label="Loading leave…" />
      ) : res.error ? (
        <ErrorState onRetry={res.reload} />
      ) : rows.length === 0 ? (
        <Card><EmptyState title="No leave requests" /></Card>
      ) : (
        <div className="flex flex-col gap-3">
          {rows.map((l) => {
            const pending = l.status.toUpperCase() === 'PENDING' || l.status.toUpperCase() === 'APPLIED';
            return (
              <Card key={l.id} className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <StatusBadge value={l.status} />
                    {l.leaveType?.name && <Badge tone="neutral">{l.leaveType.name}</Badge>}
                  </div>
                  <p className="mt-1 text-sm text-ink-muted">
                    {formatDate(l.fromDate)} → {formatDate(l.toDate)}
                    {l.reason ? ` · ${l.reason}` : ''}
                  </p>
                </div>
                {canManage && pending && (
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="success" leftIcon={Check} loading={decide.loading} onClick={() => decide.run(l.id, 'APPROVE')}>
                      Approve
                    </Button>
                    <Button size="sm" variant="ghost" leftIcon={X} loading={decide.loading} onClick={() => decide.run(l.id, 'REJECT')}>
                      Reject
                    </Button>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <FormModal
        open={applying}
        onClose={() => setApplying(false)}
        title="Apply for leave"
        onSubmit={(ev) => {
          ev.preventDefault();
          void apply.run();
        }}
        submitLabel="Apply"
        submitting={apply.loading}
        error={apply.error}
      >
        <Select
          label="Leave type"
          required
          options={(types.data ?? []).map((t) => ({ value: t.id, label: t.name }))}
          placeholder="Select a leave type"
          value={leaveTypeId}
          onChange={(e) => setLeaveTypeId(e.target.value)}
          error={apply.error?.fieldErrors?.leaveTypeId}
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input label="From" type="date" required value={fromDate} onChange={(e) => setFromDate(e.target.value)} error={apply.error?.fieldErrors?.fromDate} />
          <Input label="To" type="date" required value={toDate} onChange={(e) => setToDate(e.target.value)} error={apply.error?.fieldErrors?.toDate} />
        </div>
        <Textarea label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} />
      </FormModal>
    </div>
  );
}

function SalaryTab({ employeeId, canWrite }: { employeeId: string; canWrite: boolean }) {
  const [reloadKey, setReloadKey] = useState(0);
  const [creating, setCreating] = useState(false);
  const reload = () => setReloadKey((k) => k + 1);

  const res = useApiResource(() => hrService.getSalary(employeeId), [employeeId, reloadKey]);
  const rows = res.data ?? [];

  const [effectiveFrom, setEffectiveFrom] = useState('');
  const [componentsJson, setComponentsJson] = useState('{\n  "basic": "0"\n}');
  const create = useMutation(
    () => {
      let components: Record<string, unknown> = {};
      try {
        components = JSON.parse(componentsJson);
      } catch {
        components = {};
      }
      return hrService.createSalary(employeeId, { effectiveFrom, components });
    },
    {
      successMessage: 'Salary structure saved',
      onSuccess: () => {
        setCreating(false);
        reload();
      },
    },
  );

  if (res.loading && rows.length === 0) return <LoadingState label="Loading salary…" />;
  if (res.error) return res.error.isForbidden ? <ForbiddenState title="Salary is restricted" /> : <ErrorState onRetry={res.reload} />;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-md font-semibold text-ink">Salary structures</h2>
        {canWrite && (
          <Button size="sm" leftIcon={Plus} onClick={() => setCreating(true)}>
            New structure
          </Button>
        )}
      </div>

      {rows.length === 0 ? (
        <Card><EmptyState title="No salary structure on file" /></Card>
      ) : (
        <div className="flex flex-col gap-3">
          {rows.map((s) => (
            <Card key={s.id}>
              <div className="mb-2 text-sm text-ink-muted">
                Effective {formatDate(s.effectiveFrom)}
                {s.effectiveTo ? ` → ${formatDate(s.effectiveTo)}` : ' → current'}
              </div>
              <pre className="overflow-x-auto rounded-md bg-surface-sunken p-3 text-xs text-ink">
                {JSON.stringify(s.components, null, 2)}
              </pre>
            </Card>
          ))}
        </div>
      )}

      <FormModal
        open={creating}
        onClose={() => setCreating(false)}
        title="New salary structure"
        onSubmit={(e) => {
          e.preventDefault();
          void create.run();
        }}
        submitLabel="Save"
        submitting={create.loading}
        error={create.error}
      >
        <Input label="Effective from" type="date" required value={effectiveFrom} onChange={(e) => setEffectiveFrom(e.target.value)} error={create.error?.fieldErrors?.effectiveFrom} />
        <Textarea label="Components (JSON)" rows={6} value={componentsJson} onChange={(e) => setComponentsJson(e.target.value)} hint="Component amounts are decimal strings." />
      </FormModal>
    </div>
  );
}
