'use client';

import { useMemo, useState } from 'react';
import { Plus, Wallet, Clock, CheckCircle2, BadgeCheck } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { hasPermission } from '@/lib/permissions';
import { useListController } from '@/hooks/useListController';
import { useApiResource } from '@/hooks/useApiResource';
import { useMutation } from '@/hooks/useMutation';
import { ResourceList } from '@/components/data/ResourceList';
import { PageHeader } from '@/components/layout/PageHeader';
import { RequirePermission } from '@/components/auth/RequirePermission';
import { Button, Select, StatCard, StatusBadge, Badge, Tabs, Dropdown, type Column } from '@/components/ui';
import {
  commissionService,
  EARNING_CATEGORY_LABELS,
  type CommissionEntry,
  type CommissionRule,
  type CommissionStatus,
  type EarningCategory,
} from '@/services/commission.service';
import { payrollService, type PayrollStatement } from '@/services/payroll.service';
import { documentsService } from '@/services/documents.service';
import { formatMoney, formatDate, humanizeEnum } from '@/lib/format';
import { RuleFormModal } from './RuleFormModal';
import { ManualEarningModal } from './ManualEarningModal';

const ENTRY_STATUS_OPTIONS = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'ELIGIBLE', label: 'Eligible' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'PAID', label: 'Paid' },
  { value: 'HELD', label: 'Held' },
  { value: 'REVERSED', label: 'Reversed' },
];

const CATEGORY_FILTER_OPTIONS = (Object.keys(EARNING_CATEGORY_LABELS) as EarningCategory[]).map((c) => ({
  value: c,
  label: EARNING_CATEGORY_LABELS[c],
}));

function basisLabel(basis: string): string {
  if (basis === 'FIXED_PER_ITEM') return 'Fixed / item';
  if (basis === 'PERCENT_OF_SELLING') return '% of selling';
  if (basis === 'PERCENT_OF_NET') return '% of net';
  return humanizeEnum(basis);
}

function categoryLabel(c?: EarningCategory | null): string {
  return c ? EARNING_CATEGORY_LABELS[c] ?? humanizeEnum(c) : '—';
}

/** A short, human source reference for a ledger entry (sale / job / AMC / bonus). */
function sourceLabel(e: CommissionEntry): string {
  if (e.saleId) return `sale ${e.saleId.slice(0, 8)}…`;
  if (e.complaintId) return `job ${e.complaintId.slice(0, 8)}…`;
  if (e.amcContractId) return `AMC ${e.amcContractId.slice(0, 8)}…`;
  if (e.sourceType === 'INCENTIVE_RUN') return 'incentive run';
  if (e.sourceType === 'MANUAL') return 'manual entry';
  return '—';
}

export function CommissionView() {
  const { session } = useAuth();
  const canConfig = hasPermission(session?.permissions ?? [], 'commission:config');
  const canApprove = hasPermission(session?.permissions ?? [], 'commission:approve');
  // A technician with only commission:read sees their own ledger ("My commission").
  const selfOnly = !canConfig && !canApprove;

  const [tab, setTab] = useState<'entries' | 'rules'>('entries');

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={selfOnly ? 'My commission' : 'Commission'}
        description={
          selfOnly
            ? 'Commission earned on your sales. Amounts are set by your administrator and settled after approval.'
            : 'Technician commission rules and the earned-commission ledger. Rates are configured here, never assumed.'
        }
      />

      <CommissionSummary selfOnly={selfOnly} />
      <EarningsByCategory />

      {canConfig ? (
        <Tabs
          aria-label="Commission views"
          value={tab}
          onChange={(v) => setTab(v as 'entries' | 'rules')}
          tabs={[
            { value: 'entries', label: 'Earnings ledger' },
            { value: 'rules', label: 'Rules' },
          ]}
        />
      ) : null}

      {tab === 'entries' || !canConfig ? (
        <EntriesPanel canApprove={canApprove} canConfig={canConfig} />
      ) : (
        <RulesPanel />
      )}

      {selfOnly ? <MyStatementsPanel /> : null}
    </div>
  );
}

/** A technician's own monthly payroll statements, with salary-slip download. */
function MyStatementsPanel() {
  const c = useListController<PayrollStatement>((q) => payrollService.listStatements(q), { sortBy: 'createdAt', sortDir: 'desc', searchable: false, pageSize: 6 });
  const dl = useMutation(async (id: string) => documentsService.preview('salary-slip', id), {});

  const columns: Column<PayrollStatement>[] = [
    { key: 'statementNo', header: 'Statement', primary: true, render: (r) => <span className="font-mono text-sm text-ink">{r.statementNo}</span> },
    { key: 'netAmount', header: 'Net pay', align: 'right', render: (r) => <span className="font-semibold text-ink">{formatMoney(r.netAmount)}</span> },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge value={r.status} /> },
    {
      key: 'slip', header: '', align: 'right',
      render: (r) => (
        <button type="button" onClick={() => void dl.run(r.id)} className="focus-ring inline-flex h-9 items-center rounded-md px-3 text-sm font-medium text-primary hover:underline">
          Salary slip
        </button>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-semibold text-ink">My salary statements</p>
      <ResourceList
        controller={c}
        columns={columns}
        rowKey={(r) => r.id}
        searchable={false}
        emptyTitle="No salary statements yet"
        emptyDescription="Your monthly statement appears here once payroll is run for the month."
      />
    </div>
  );
}

/** Earnings broken down by category (service / product / AMC / incentives / bonuses). */
function EarningsByCategory() {
  const res = useApiResource(() => commissionService.earnings(), []);
  const rows = (res.data?.byCategory ?? []).filter((r) => r.category && Number(r.total) !== 0);
  if (!res.loading && rows.length === 0) return null;
  return (
    <div className="rounded-2xl bg-surface p-4 shadow-neu-sm">
      <p className="mb-3 text-sm font-semibold text-ink">Earnings by type</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {rows.map((r) => (
          <div key={r.category} className="flex flex-col rounded-xl bg-surface-sunken px-3 py-2">
            <span className="truncate text-xs font-medium text-ink-muted">{categoryLabel(r.category)}</span>
            <span className="text-base font-semibold text-ink">{formatMoney(r.total)}</span>
            <span className="text-xs text-ink-subtle">{r.count} entr{r.count === 1 ? 'y' : 'ies'}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function CommissionSummary({ selfOnly }: { selfOnly: boolean }) {
  const summary = useApiResource(() => commissionService.summary(), [selfOnly]);
  const byStatus = useMemo(() => {
    const map = new Map<string, { total: number; count: number }>();
    for (const r of summary.data ?? []) map.set(r.status, { total: Number(r.total) || 0, count: r.count });
    return map;
  }, [summary.data]);
  const get = (s: CommissionStatus) => byStatus.get(s) ?? { total: 0, count: 0 };

  const pending = get('PENDING');
  const eligible = get('ELIGIBLE');
  const approved = get('APPROVED');
  const paid = get('PAID');

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <StatCard label="Pending" value={formatMoney(pending.total)} hint={`${pending.count} entr${pending.count === 1 ? 'y' : 'ies'}`} icon={Clock} tone="warning" loading={summary.loading} />
      <StatCard label="Eligible" value={formatMoney(eligible.total)} hint={`${eligible.count} entr${eligible.count === 1 ? 'y' : 'ies'}`} icon={BadgeCheck} tone="info" loading={summary.loading} />
      <StatCard label="Approved" value={formatMoney(approved.total)} hint={`${approved.count} entr${approved.count === 1 ? 'y' : 'ies'}`} icon={CheckCircle2} tone="primary" loading={summary.loading} />
      <StatCard label="Paid" value={formatMoney(paid.total)} hint={`${paid.count} entr${paid.count === 1 ? 'y' : 'ies'}`} icon={Wallet} tone="success" loading={summary.loading} />
    </div>
  );
}

function EntriesPanel({ canApprove, canConfig }: { canApprove: boolean; canConfig: boolean }) {
  const [bonusOpen, setBonusOpen] = useState(false);
  const c = useListController<CommissionEntry>((q) => commissionService.listEntries(q), {
    sortBy: 'earnedAt',
    sortDir: 'desc',
    searchable: false,
  });

  const act = useMutation(
    async (fn: () => Promise<unknown>) => fn(),
    { successMessage: 'Commission updated', onSuccess: () => c.reload() },
  );

  const actionsFor = (e: CommissionEntry) => {
    const items: { label: string; onSelect: () => void }[] = [];
    if (e.status === 'PENDING' || e.status === 'HELD') items.push({ label: 'Mark eligible', onSelect: () => act.run(() => commissionService.markEligible(e.id)) });
    if (e.status === 'ELIGIBLE') items.push({ label: 'Approve', onSelect: () => act.run(() => commissionService.approve(e.id)) });
    if (e.status === 'APPROVED') items.push({ label: 'Mark paid', onSelect: () => act.run(() => commissionService.pay(e.id)) });
    if (e.status !== 'PAID' && e.status !== 'REVERSED' && e.status !== 'HELD') items.push({ label: 'Hold', onSelect: () => act.run(() => commissionService.hold(e.id)) });
    return items;
  };

  const columns: Column<CommissionEntry>[] = [
    {
      key: 'earnedAt',
      header: 'Date',
      primary: true,
      render: (r) => (
        <div className="flex flex-col">
          <span className="text-ink">{formatDate(r.earnedAt ?? r.createdAt)}</span>
          <span className="font-mono text-xs text-ink-subtle">{sourceLabel(r)}</span>
        </div>
      ),
    },
    { key: 'category', header: 'Type', render: (r) => <Badge tone="neutral" size="sm">{categoryLabel(r.category)}</Badge> },
    { key: 'basis', header: 'Basis', hideOnMobile: true, render: (r) => `${basisLabel(r.basis)} @ ${Number(r.rate)}` },
    { key: 'baseAmount', header: 'Base', align: 'right', hideOnMobile: true, render: (r) => formatMoney(r.baseAmount) },
    {
      key: 'amount',
      header: 'Commission',
      align: 'right',
      render: (r) => (
        <span className={Number(r.amount) < 0 ? 'font-semibold text-danger-ink' : 'font-semibold text-ink'}>{formatMoney(r.amount)}</span>
      ),
    },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge value={r.status} /> },
    ...(canApprove
      ? [
          {
            key: 'actions',
            header: '',
            align: 'right' as const,
            render: (r: CommissionEntry) => {
              const items = actionsFor(r);
              if (items.length === 0) return <span className="text-xs text-ink-subtle">—</span>;
              return (
                <Dropdown
                  label="Commission entry actions"
                  align="end"
                  items={items}
                  trigger={<span className="focus-ring inline-flex h-9 items-center rounded-md px-3 text-sm font-medium text-primary hover:underline">Actions</span>}
                />
              );
            },
          },
        ]
      : []),
  ];

  return (
    <>
      {canConfig ? (
        <div className="flex justify-end">
          <Button variant="secondary" leftIcon={Plus} onClick={() => setBonusOpen(true)}>
            Record bonus
          </Button>
        </div>
      ) : null}
      <ResourceList
        controller={c}
        columns={columns}
        rowKey={(r) => r.id}
        searchable={false}
        emptyTitle="No earnings yet"
        emptyDescription="Earnings appear here as jobs are verified, AMCs paid, sales confirmed, feedback received or bonuses recorded."
        filters={
          <div className="flex flex-col gap-2 sm:flex-row">
            <Select
              aria-label="Filter by type"
              options={CATEGORY_FILTER_OPTIONS}
              placeholder="All types"
              value={c.filters.category ?? ''}
              onChange={(e) => c.setFilter('category', e.target.value)}
              containerClassName="w-full sm:w-52"
            />
            <Select
              aria-label="Filter by status"
              options={ENTRY_STATUS_OPTIONS}
              placeholder="All statuses"
              value={c.filters.status ?? ''}
              onChange={(e) => c.setFilter('status', e.target.value)}
              containerClassName="w-full sm:w-44"
            />
          </div>
        }
      />
      <ManualEarningModal open={bonusOpen} onClose={() => setBonusOpen(false)} onSaved={() => c.reload()} />
    </>
  );
}

function RulesPanel() {
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CommissionRule | null>(null);
  const c = useListController<CommissionRule>((q) => commissionService.listRules(q), {
    sortBy: 'createdAt',
    sortDir: 'desc',
    searchable: true,
  });

  const act = useMutation(async (fn: () => Promise<unknown>) => fn(), {
    successMessage: 'Rule updated',
    onSuccess: () => c.reload(),
  });

  const columns: Column<CommissionRule>[] = [
    {
      key: 'name',
      header: 'Rule',
      primary: true,
      render: (r) => (
        <div className="flex flex-col">
          <span className="font-semibold text-ink">{r.name}</span>
          <span className="text-xs text-ink-subtle">v{r.version} · {basisLabel(r.basis)} @ {Number(r.rate)}</span>
        </div>
      ),
    },
    {
      key: 'scope',
      header: 'Applies to',
      hideOnMobile: true,
      render: (r) => (
        <div className="flex flex-wrap gap-1">
          <Badge tone="primary" size="sm">{humanizeEnum(r.ruleType ?? 'SALE')}</Badge>
          {r.ruleType === 'SALE' && <Badge tone="neutral" size="sm">{r.itemKind ? humanizeEnum(r.itemKind) : 'Any item'}</Badge>}
          {r.technicianId && <Badge tone="info" size="sm">Technician</Badge>}
          {r.productModelId && <Badge tone="info" size="sm">Product</Badge>}
          {r.amcPlanId && <Badge tone="info" size="sm">Plan</Badge>}
          {r.minRating != null && <Badge tone="info" size="sm">★ ≥ {r.minRating}</Badge>}
        </div>
      ),
    },
    { key: 'isActive', header: 'Status', render: (r) => (r.isActive ? <Badge tone="success">Active</Badge> : <Badge tone="neutral">Inactive</Badge>) },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (r) => (
        <Dropdown
          label="Commission rule actions"
          align="end"
          items={
            r.isActive
              ? [{ label: 'Deactivate', onSelect: () => act.run(() => commissionService.deactivateRule(r.id)) }]
              : [
                  { label: 'Edit', onSelect: () => { setEditing(r); setFormOpen(true); } },
                  { label: 'Activate', onSelect: () => act.run(() => commissionService.activateRule(r.id)) },
                ]
          }
          trigger={<span className="focus-ring inline-flex h-9 items-center rounded-md px-3 text-sm font-medium text-primary hover:underline">Actions</span>}
        />
      ),
    },
  ];

  return (
    <>
      <div className="flex justify-end">
        <RequirePermission anyOf={['commission:config']}>
          <Button leftIcon={Plus} onClick={() => { setEditing(null); setFormOpen(true); }}>
            New rule
          </Button>
        </RequirePermission>
      </div>
      <ResourceList
        controller={c}
        columns={columns}
        rowKey={(r) => r.id}
        searchable
        searchPlaceholder="Search rules…"
        emptyTitle="No commission rules"
        emptyDescription="Create a rule, then activate it to start earning commission on sales."
      />
      <RuleFormModal open={formOpen} onClose={() => setFormOpen(false)} rule={editing} onSaved={() => c.reload()} />
    </>
  );
}
