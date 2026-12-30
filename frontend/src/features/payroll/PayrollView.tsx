'use client';

import { useState } from 'react';
import { Plus, Play } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { hasPermission } from '@/lib/permissions';
import { useListController } from '@/hooks/useListController';
import { useMutation } from '@/hooks/useMutation';
import { ResourceList } from '@/components/data/ResourceList';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button, Select, Input, Badge, StatusBadge, Tabs, Dropdown, Card, type Column } from '@/components/ui';
import { EntitySelect, type EntityOption } from '@/components/forms/EntitySelect';
import { useApiResource } from '@/hooks/useApiResource';
import {
  payrollService,
  type PayrollStatement,
  type TechnicianAdvance,
  type TechnicianDeduction,
  type SalesIncentiveTarget,
} from '@/services/payroll.service';
import { technicianOptions } from '@/features/shared/pickers';
import { formatMoney, formatDate, humanizeEnum } from '@/lib/format';
import { StatementDetailDrawer } from './StatementDetailDrawer';
import { SalaryFormModal } from './SalaryFormModal';
import { AdvanceFormModal } from './AdvanceFormModal';
import { DeductionFormModal } from './DeductionFormModal';
import { IncentiveTargetFormModal } from './IncentiveTargetFormModal';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTH_OPTIONS = MONTHS.map((m, i) => ({ value: String(i + 1), label: m }));
const now = new Date();

type Tab = 'statements' | 'salary' | 'advances' | 'deductions' | 'incentives';

export function PayrollView() {
  const { session } = useAuth();
  const canProcess = hasPermission(session?.permissions ?? [], 'payroll:process');
  const canConfig = hasPermission(session?.permissions ?? [], 'payroll:config');
  const [tab, setTab] = useState<Tab>('statements');

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Payroll"
        description="Technician monthly payroll: fixed salary plus earnings from the commission ledger, less advances and deductions. Approve, pay and lock each month."
      />
      <Tabs
        aria-label="Payroll views"
        value={tab}
        onChange={(v) => setTab(v as Tab)}
        tabs={[
          { value: 'statements', label: 'Statements' },
          { value: 'salary', label: 'Salary' },
          { value: 'advances', label: 'Advances' },
          { value: 'deductions', label: 'Deductions' },
          { value: 'incentives', label: 'Incentives' },
        ]}
      />
      {tab === 'statements' && <StatementsPanel canProcess={canProcess} />}
      {tab === 'salary' && <SalaryPanel canConfig={canConfig} />}
      {tab === 'advances' && <AdvancesPanel canConfig={canConfig} />}
      {tab === 'deductions' && <DeductionsPanel canConfig={canConfig} />}
      {tab === 'incentives' && <IncentivesPanel canConfig={canConfig} canProcess={canProcess} />}
    </div>
  );
}

const STATEMENT_STATUS_OPTIONS = [
  { value: 'DRAFT', label: 'Draft' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'PAID', label: 'Paid' },
  { value: 'LOCKED', label: 'Locked' },
];

function PeriodPicker({ year, month, setYear, setMonth }: { year: string; month: string; setYear: (v: string) => void; setMonth: (v: string) => void }) {
  return (
    <div className="flex gap-2">
      <Select aria-label="Month" options={MONTH_OPTIONS} value={month} onChange={(e) => setMonth(e.target.value)} containerClassName="w-36" />
      <Input aria-label="Year" type="number" min={2000} max={2100} value={year} onChange={(e) => setYear(e.target.value)} containerClassName="w-24" />
    </div>
  );
}

function StatementsPanel({ canProcess }: { canProcess: boolean }) {
  const [year, setYear] = useState(String(now.getFullYear()));
  const [month, setMonth] = useState(String(now.getMonth() + 1));
  const [openId, setOpenId] = useState<string | null>(null);

  const c = useListController<PayrollStatement>((q) => payrollService.listStatements(q), { sortBy: 'createdAt', sortDir: 'desc', searchable: false });
  const gen = useMutation(
    () => payrollService.generate({ year: Number(year), month: Number(month) }),
    { successMessage: 'Payroll generated for the period', onSuccess: () => c.reload() },
  );

  const columns: Column<PayrollStatement>[] = [
    { key: 'statementNo', header: 'Statement', primary: true, render: (r) => <span className="font-mono text-sm text-ink">{r.statementNo}</span> },
    { key: 'fixedSalary', header: 'Salary', align: 'right', hideOnMobile: true, render: (r) => formatMoney(r.fixedSalary) },
    { key: 'earningsTotal', header: 'Earnings', align: 'right', hideOnMobile: true, render: (r) => formatMoney(r.earningsTotal) },
    { key: 'deductionTotal', header: 'Deductions', align: 'right', hideOnMobile: true, render: (r) => (Number(r.deductionTotal) ? `- ${formatMoney(r.deductionTotal)}` : '—') },
    { key: 'netAmount', header: 'Net', align: 'right', render: (r) => <span className="font-semibold text-ink">{formatMoney(r.netAmount)}</span> },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge value={r.status} /> },
  ];

  return (
    <>
      {canProcess ? (
        <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-ink">Generate payroll</p>
            <p className="text-xs text-ink-subtle">Creates / refreshes a draft statement per technician for the chosen month. Paid and locked statements are never recomputed.</p>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <PeriodPicker year={year} month={month} setYear={setYear} setMonth={setMonth} />
            <Button leftIcon={Play} loading={gen.loading} onClick={() => void gen.run()}>Generate</Button>
          </div>
        </Card>
      ) : null}
      <ResourceList
        controller={c}
        columns={columns}
        rowKey={(r) => r.id}
        searchable={false}
        onRowClick={(r) => setOpenId(r.id)}
        emptyTitle="No statements yet"
        emptyDescription="Generate payroll for a month to create statements."
        filters={
          <Select aria-label="Filter by status" options={STATEMENT_STATUS_OPTIONS} placeholder="All statuses" value={c.filters.status ?? ''} onChange={(e) => c.setFilter('status', e.target.value)} containerClassName="w-full sm:w-44" />
        }
      />
      <StatementDetailDrawer statementId={openId} canProcess={canProcess} onClose={() => setOpenId(null)} onChanged={() => c.reload()} />
    </>
  );
}

function SalaryPanel({ canConfig }: { canConfig: boolean }) {
  const [techId, setTechId] = useState('');
  const [techOpt, setTechOpt] = useState<EntityOption | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const hist = useApiResource(() => (techId ? payrollService.salaryHistory(techId) : Promise.resolve([])), [techId]);

  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="w-full sm:max-w-sm">
          <EntitySelect
            label="Technician"
            placeholder="Select a technician to view / set salary"
            value={techId || null}
            selected={techOpt}
            onChange={(v, opt) => { setTechId(v ?? ''); setTechOpt(opt); }}
            fetchOptions={technicianOptions}
          />
        </div>
        {canConfig && techId ? <Button leftIcon={Plus} onClick={() => setFormOpen(true)}>Set salary</Button> : null}
      </Card>

      {techId ? (
        <Card className="p-4">
          <p className="mb-3 text-sm font-semibold text-ink">Salary history</p>
          {hist.loading ? (
            <p className="text-sm text-ink-subtle">Loading…</p>
          ) : (hist.data ?? []).length === 0 ? (
            <p className="text-sm text-ink-subtle">No salary set for this technician yet.</p>
          ) : (
            <div className="flex flex-col divide-y divide-line">
              {(hist.data ?? []).map((row) => (
                <div key={row.id} className="flex items-center justify-between py-2">
                  <div className="flex flex-col">
                    <span className="font-semibold text-ink">{formatMoney(row.monthlyAmount)}/mo</span>
                    <span className="text-xs text-ink-subtle">From {formatDate(row.effectiveFrom)}{row.effectiveTo ? ` to ${formatDate(row.effectiveTo)}` : ' (current)'}</span>
                  </div>
                  {!row.effectiveTo ? <Badge tone="success" size="sm">Active</Badge> : <Badge tone="neutral" size="sm">Past</Badge>}
                </div>
              ))}
            </div>
          )}
        </Card>
      ) : (
        <p className="text-sm text-ink-subtle">Choose a technician to view or set their monthly salary.</p>
      )}

      <SalaryFormModal open={formOpen} onClose={() => setFormOpen(false)} onSaved={() => hist.reload()} technicianId={techId} technicianLabel={techOpt?.label} />
    </div>
  );
}

function AdvancesPanel({ canConfig }: { canConfig: boolean }) {
  const [formOpen, setFormOpen] = useState(false);
  const c = useListController<TechnicianAdvance>((q) => payrollService.listAdvances(q), { sortBy: 'advancedAt', sortDir: 'desc', searchable: false });
  const act = useMutation(async (fn: () => Promise<unknown>) => fn(), { successMessage: 'Advance updated', onSuccess: () => c.reload() });

  const columns: Column<TechnicianAdvance>[] = [
    { key: 'advanceNo', header: 'Advance', primary: true, render: (r) => <span className="font-mono text-sm text-ink">{r.advanceNo}</span> },
    { key: 'amount', header: 'Amount', align: 'right', render: (r) => formatMoney(r.amount) },
    { key: 'recoveredAmount', header: 'Recovered', align: 'right', hideOnMobile: true, render: (r) => formatMoney(r.recoveredAmount) },
    { key: 'perPeriodAmount', header: 'Per month', align: 'right', hideOnMobile: true, render: (r) => (r.perPeriodAmount ? formatMoney(r.perPeriodAmount) : '—') },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge value={r.status} /> },
    {
      key: 'actions', header: '', align: 'right',
      render: (r) => (canConfig && r.status === 'OUTSTANDING' && Number(r.recoveredAmount) === 0
        ? <Dropdown label="Advance actions" align="end" items={[{ label: 'Cancel advance', onSelect: () => act.run(() => payrollService.cancelAdvance(r.id)) }]} trigger={<span className="focus-ring inline-flex h-9 items-center rounded-md px-3 text-sm font-medium text-primary hover:underline">Actions</span>} />
        : <span className="text-xs text-ink-subtle">—</span>),
    },
  ];

  return (
    <>
      {canConfig ? <div className="flex justify-end"><Button leftIcon={Plus} onClick={() => setFormOpen(true)}>Record advance</Button></div> : null}
      <ResourceList controller={c} columns={columns} rowKey={(r) => r.id} searchable={false} emptyTitle="No advances" emptyDescription="Record an advance; it is recovered from future payroll." />
      <AdvanceFormModal open={formOpen} onClose={() => setFormOpen(false)} onSaved={() => c.reload()} />
    </>
  );
}

function DeductionsPanel({ canConfig }: { canConfig: boolean }) {
  const [formOpen, setFormOpen] = useState(false);
  const c = useListController<TechnicianDeduction>((q) => payrollService.listDeductions(q), { sortBy: 'createdAt', sortDir: 'desc', searchable: false });
  const act = useMutation(async (fn: () => Promise<unknown>) => fn(), { successMessage: 'Deduction updated', onSuccess: () => c.reload() });

  const columns: Column<TechnicianDeduction>[] = [
    { key: 'category', header: 'Type', primary: true, render: (r) => humanizeEnum(r.category) },
    { key: 'amount', header: 'Amount', align: 'right', render: (r) => `- ${formatMoney(r.amount)}` },
    { key: 'reason', header: 'Reason', hideOnMobile: true, render: (r) => r.reason ?? '—' },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge value={r.status} /> },
    {
      key: 'actions', header: '', align: 'right',
      render: (r) => (canConfig && r.status === 'PENDING'
        ? <Dropdown label="Deduction actions" align="end" items={[{ label: 'Cancel', onSelect: () => act.run(() => payrollService.cancelDeduction(r.id)) }]} trigger={<span className="focus-ring inline-flex h-9 items-center rounded-md px-3 text-sm font-medium text-primary hover:underline">Actions</span>} />
        : <span className="text-xs text-ink-subtle">—</span>),
    },
  ];

  return (
    <>
      {canConfig ? <div className="flex justify-end"><Button leftIcon={Plus} onClick={() => setFormOpen(true)}>Record deduction</Button></div> : null}
      <ResourceList controller={c} columns={columns} rowKey={(r) => r.id} searchable={false} emptyTitle="No deductions" emptyDescription="Record a deduction; it applies to the next payroll." />
      <DeductionFormModal open={formOpen} onClose={() => setFormOpen(false)} onSaved={() => c.reload()} />
    </>
  );
}

function IncentivesPanel({ canConfig, canProcess }: { canConfig: boolean; canProcess: boolean }) {
  const [formOpen, setFormOpen] = useState(false);
  const [year, setYear] = useState(String(now.getFullYear()));
  const [month, setMonth] = useState(String(now.getMonth() + 1));
  const c = useListController<SalesIncentiveTarget>((q) => payrollService.listTargets(q), { sortBy: 'createdAt', sortDir: 'desc', searchable: false });
  const act = useMutation(async (fn: () => Promise<unknown>) => fn(), { successMessage: 'Target updated', onSuccess: () => c.reload() });
  const run = useMutation(
    () => payrollService.runIncentives({ year: Number(year), month: Number(month) }),
    { successMessage: (r) => `Incentive run complete — ${r.results.filter((x) => x.created).length} generated`, },
  );

  const columns: Column<SalesIncentiveTarget>[] = [
    { key: 'name', header: 'Target', primary: true, render: (r) => (
      <div className="flex flex-col"><span className="font-semibold text-ink">{r.name}</span><span className="text-xs text-ink-subtle">{r.technicianId ? 'One technician' : 'All technicians'}</span></div>
    ) },
    { key: 'targetAmount', header: 'Target', align: 'right', hideOnMobile: true, render: (r) => formatMoney(r.targetAmount) },
    { key: 'reward', header: 'Reward', align: 'right', render: (r) => (r.basis === 'FIXED_PER_ITEM' ? formatMoney(r.rate) : `${Number(r.rate)}%`) },
    { key: 'isActive', header: 'Status', render: (r) => (r.isActive ? <Badge tone="success">Active</Badge> : <Badge tone="neutral">Inactive</Badge>) },
    {
      key: 'actions', header: '', align: 'right',
      render: (r) => (canConfig
        ? <Dropdown label="Target actions" align="end" items={r.isActive ? [{ label: 'Deactivate', onSelect: () => act.run(() => payrollService.deactivateTarget(r.id)) }] : [{ label: 'Activate', onSelect: () => act.run(() => payrollService.activateTarget(r.id)) }]} trigger={<span className="focus-ring inline-flex h-9 items-center rounded-md px-3 text-sm font-medium text-primary hover:underline">Actions</span>} />
        : <span className="text-xs text-ink-subtle">—</span>),
    },
  ];

  return (
    <>
      {canProcess ? (
        <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-ink">Run monthly incentives</p>
            <p className="text-xs text-ink-subtle">Evaluates active targets for the month and generates rewards for technicians who met them. Safe to re-run — rewards are not duplicated.</p>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <PeriodPicker year={year} month={month} setYear={setYear} setMonth={setMonth} />
            <Button variant="secondary" leftIcon={Play} loading={run.loading} onClick={() => void run.run()}>Run</Button>
          </div>
        </Card>
      ) : null}
      {canConfig ? <div className="flex justify-end"><Button leftIcon={Plus} onClick={() => setFormOpen(true)}>New target</Button></div> : null}
      <ResourceList controller={c} columns={columns} rowKey={(r) => r.id} searchable={false} emptyTitle="No incentive targets" emptyDescription="Create a target, activate it, then run incentives for a month." />
      <IncentiveTargetFormModal open={formOpen} onClose={() => setFormOpen(false)} onSaved={() => c.reload()} />
    </>
  );
}
