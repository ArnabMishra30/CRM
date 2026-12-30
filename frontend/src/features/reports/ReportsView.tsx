'use client';

import { useState } from 'react';
import {
  ClipboardList,
  AlertTriangle,
  ReceiptText,
  PackageSearch,
  ShieldCheck,
  Info,
  SlidersHorizontal,
} from 'lucide-react';
import { useApiResource } from '@/hooks/useApiResource';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  Card,
  CardTitle,
  CardDescription,
  StatCard,
  Input,
  DatePicker,
  Button,
  Badge,
  LoadingState,
  ErrorState,
  Tabs,
  DataTable,
  type Column,
  type TabItem,
} from '@/components/ui';
import { DonutChart, CHART_SEQUENCE, type DonutSlice } from '@/components/charts/DonutChart';
import { reportsService } from '@/services/reports.service';
import { formatMoney, formatNumber, humanizeEnum } from '@/lib/format';
import { useAuth } from '@/hooks/useAuth';
import { hasAnyPermission } from '@/lib/permissions';
import { TabularReports } from './TabularReports';
import { SalesReports } from './SalesReports';

const BASE_TABS: TabItem[] = [
  { value: 'tabular', label: 'Operational reports' },
  { value: 'complaints', label: 'Complaints' },
  { value: 'claims', label: 'Claims' },
  { value: 'inventory', label: 'Inventory' },
  { value: 'technicians', label: 'Technicians' },
  { value: 'amc', label: 'AMC' },
];
const SALES_TAB: TabItem = { value: 'sales', label: 'Sales & commission' };

function recordToSlices(rec: Record<string, number> | undefined): DonutSlice[] {
  if (!rec) return [];
  return Object.entries(rec).map(([k, v], i) => ({
    label: humanizeEnum(k),
    value: v,
    color: CHART_SEQUENCE[i % CHART_SEQUENCE.length],
  }));
}

export function ReportsView() {
  const { session } = useAuth();
  const [tab, setTab] = useState('tabular');
  const showSales = hasAnyPermission(session?.permissions ?? [], ['sales:read', 'commission:read']);
  const tabs = showSales ? [...BASE_TABS, SALES_TAB] : BASE_TABS;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Reports" description="Operational row-level reports and summaries, scope-filtered by the backend." />
      <Tabs tabs={tabs} value={tab} onChange={setTab} aria-label="Report type" className="border-b border-border pb-2" />

      {tab === 'tabular' && <TabularReports />}
      {tab === 'sales' && <SalesReports />}
      {tab === 'complaints' && <ComplaintsReport />}
      {tab === 'claims' && <ClaimsReport />}
      {tab === 'inventory' && <InventoryReport />}
      {tab === 'technicians' && <TechniciansReport />}
      {tab === 'amc' && <AmcReport />}

      {tab !== 'tabular' && tab !== 'sales' && (
        <p className="flex items-center gap-1.5 text-xs text-ink-subtle">
          <Info className="h-3.5 w-3.5 shrink-0" aria-hidden />
          These are aggregate summary views. The eight reference row-level reports — with filters and CSV export — are under “Operational reports”.
        </p>
      )}
    </div>
  );
}

/* ---------- Complaints ---------- */
function ComplaintsReport() {
  const [branchId, setBranchId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [applied, setApplied] = useState({ branchId: '', from: '', to: '' });
  const r = useApiResource(
    () => reportsService.complaintSummary({ branchId: applied.branchId || undefined, from: applied.from || undefined, to: applied.to || undefined }),
    [applied],
  );
  return (
    <div className="flex flex-col gap-5">
      <FilterBar onApply={() => setApplied({ branchId, from, to })}>
        <Input label="Branch ID" value={branchId} onChange={(e) => setBranchId(e.target.value)} placeholder="All in scope" containerClassName="w-full sm:w-52" />
        <DatePicker label="From" value={from} onChange={(e) => setFrom(e.target.value)} containerClassName="w-full sm:w-44" />
        <DatePicker label="To" value={to} onChange={(e) => setTo(e.target.value)} containerClassName="w-full sm:w-44" />
      </FilterBar>
      {r.loading && !r.data ? (
        <LoadingState label="Loading report…" />
      ) : r.error || !r.data ? (
        <ErrorState onRetry={r.reload} />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard label="Total complaints" value={formatNumber(r.data.total)} icon={ClipboardList} tone="primary" />
            <StatCard label="Open" value={formatNumber(r.data.open)} icon={ClipboardList} tone="info" />
            <StatCard label="SLA breached" value={formatNumber(r.data.slaBreached)} icon={AlertTriangle} tone="danger" />
          </div>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Card>
              <CardTitle className="mb-1">By status</CardTitle>
              <CardDescription className="mb-4">Distribution across the complaint lifecycle.</CardDescription>
              <DonutChart slices={recordToSlices(r.data.byStatus)} centerLabel="complaints" />
            </Card>
            <Card>
              <CardTitle className="mb-1">By priority</CardTitle>
              <CardDescription className="mb-4">How urgent the current workload is.</CardDescription>
              <DonutChart slices={recordToSlices(r.data.byPriority)} centerLabel="complaints" />
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

/* ---------- Claims ---------- */
function ClaimsReport() {
  const now = new Date();
  const [branchId, setBranchId] = useState('');
  const [year, setYear] = useState(String(now.getFullYear()));
  const [month, setMonth] = useState('');
  const [applied, setApplied] = useState({ branchId: '', year: String(now.getFullYear()), month: '' });
  const r = useApiResource(
    () =>
      reportsService.claimSummary({
        branchId: applied.branchId || undefined,
        year: applied.year ? Number(applied.year) : undefined,
        month: applied.month ? Number(applied.month) : undefined,
      }),
    [applied],
  );
  const columns: Column<{ status: string; count: number; payout: string }>[] = [
    { key: 'status', header: 'Status', primary: true, render: (x) => humanizeEnum(x.status) },
    { key: 'count', header: 'Count', align: 'right', render: (x) => formatNumber(x.count) },
    { key: 'payout', header: 'Payout', align: 'right', render: (x) => formatMoney(x.payout) },
  ];
  return (
    <div className="flex flex-col gap-5">
      <FilterBar onApply={() => setApplied({ branchId, year, month })}>
        <Input label="Branch ID" value={branchId} onChange={(e) => setBranchId(e.target.value)} placeholder="All in scope" containerClassName="w-full sm:w-52" />
        <Input label="Year" type="number" value={year} onChange={(e) => setYear(e.target.value)} containerClassName="w-full sm:w-28" />
        <Input label="Month" type="number" min={1} max={12} value={month} onChange={(e) => setMonth(e.target.value)} placeholder="All" containerClassName="w-full sm:w-28" />
      </FilterBar>
      {r.loading && !r.data ? (
        <LoadingState label="Loading report…" />
      ) : r.error || !r.data ? (
        <ErrorState onRetry={r.reload} />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <StatCard label="Total claims" value={formatNumber(r.data.totalClaims)} icon={ReceiptText} tone="primary" />
            <StatCard label="Total payout" value={formatMoney(r.data.totalPayout)} icon={ReceiptText} tone="success" />
          </div>
          <Card padding="none" className="overflow-hidden">
            <div className="p-3">
              <DataTable
                columns={columns}
                data={r.data.byStatus ?? []}
                rowKey={(x) => x.status}
                emptyTitle="No claim data"
              />
            </div>
          </Card>
        </>
      )}
    </div>
  );
}

/* ---------- Inventory ---------- */
function InventoryReport() {
  const [locationId, setLocationId] = useState('');
  const [applied, setApplied] = useState('');
  const r = useApiResource(() => reportsService.inventorySummary({ locationId: applied || undefined }), [applied]);
  const columns: Column<{ condition: string; quantity: number; reserved: number }>[] = [
    { key: 'condition', header: 'Condition', primary: true, render: (x) => humanizeEnum(x.condition) },
    { key: 'quantity', header: 'Quantity', align: 'right', render: (x) => formatNumber(x.quantity) },
    { key: 'reserved', header: 'Reserved', align: 'right', render: (x) => formatNumber(x.reserved) },
  ];
  return (
    <div className="flex flex-col gap-5">
      <FilterBar onApply={() => setApplied(locationId)}>
        <Input label="Location ID" value={locationId} onChange={(e) => setLocationId(e.target.value)} placeholder="All in scope" containerClassName="w-full sm:w-64" />
      </FilterBar>
      {r.loading && !r.data ? (
        <LoadingState label="Loading report…" />
      ) : r.error || !r.data ? (
        <ErrorState onRetry={r.reload} />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <StatCard
              label="Stock lines"
              value={formatNumber((r.data.byCondition ?? []).length)}
              icon={PackageSearch}
              tone="primary"
            />
            <StatCard
              label="Zero / negative lines"
              value={formatNumber(r.data.zeroOrNegativeLines)}
              icon={AlertTriangle}
              tone={r.data.zeroOrNegativeLines > 0 ? 'warning' : 'success'}
            />
          </div>
          <Card padding="none" className="overflow-hidden">
            <div className="p-3">
              <DataTable columns={columns} data={r.data.byCondition ?? []} rowKey={(x) => x.condition} emptyTitle="No stock data" />
            </div>
          </Card>
        </>
      )}
    </div>
  );
}

/* ---------- Technicians ---------- */
function TechniciansReport() {
  const [branchId, setBranchId] = useState('');
  const [applied, setApplied] = useState('');
  const r = useApiResource(() => reportsService.technicianPerformance({ branchId: applied || undefined }), [applied]);
  return (
    <div className="flex flex-col gap-5">
      <FilterBar onApply={() => setApplied(branchId)}>
        <Input label="Branch ID" value={branchId} onChange={(e) => setBranchId(e.target.value)} placeholder="All in scope" containerClassName="w-full sm:w-64" />
      </FilterBar>
      {r.loading && !r.data ? (
        <LoadingState label="Loading report…" />
      ) : r.error || !r.data ? (
        <ErrorState onRetry={r.reload} />
      ) : (
        <Card>
          <CardTitle className="mb-1">Technicians by standing</CardTitle>
          <CardDescription className="mb-4">Good / watch / blocked distribution across your scope.</CardDescription>
          <DonutChart slices={recordToSlices(r.data.byStanding)} centerLabel="technicians" />
        </Card>
      )}
    </div>
  );
}

/* ---------- AMC ---------- */
function AmcReport() {
  const [branchId, setBranchId] = useState('');
  const [applied, setApplied] = useState('');
  const r = useApiResource(() => reportsService.amcSummary({ branchId: applied || undefined }), [applied]);
  return (
    <div className="flex flex-col gap-5">
      <FilterBar onApply={() => setApplied(branchId)}>
        <Input label="Branch ID" value={branchId} onChange={(e) => setBranchId(e.target.value)} placeholder="All in scope" containerClassName="w-full sm:w-64" />
      </FilterBar>
      {r.loading && !r.data ? (
        <LoadingState label="Loading report…" />
      ) : r.error || !r.data ? (
        <ErrorState onRetry={r.reload} />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Card>
            <CardTitle className="mb-1">Contracts by status</CardTitle>
            <CardDescription className="mb-4">Active, expiring, expired and more.</CardDescription>
            <DonutChart slices={recordToSlices(r.data.byStatus)} centerLabel="contracts" />
          </Card>
          <Card className="flex flex-col justify-center">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-warning" aria-hidden />
              <CardTitle>Renewals due</CardTitle>
            </div>
            <p className="mt-3 text-4xl font-semibold tabular-nums text-ink">{formatNumber(r.data.expiringIn30Days)}</p>
            <p className="mt-1 text-sm text-ink-muted">
              contracts expiring in the next 30 days {r.data.expiringIn30Days > 0 && <Badge tone="warning" className="ml-1">Action needed</Badge>}
            </p>
          </Card>
        </div>
      )}
    </div>
  );
}

/* ---------- shared filter bar ---------- */
function FilterBar({ children, onApply }: { children: React.ReactNode; onApply: () => void }) {
  return (
    <Card elevation="flat" className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
      {children}
      <Button variant="secondary" onClick={onApply} className="sm:mb-0.5" leftIcon={SlidersHorizontal}>
        Apply
      </Button>
    </Card>
  );
}
