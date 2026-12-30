'use client';

import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { hasPermission } from '@/lib/permissions';
import { useListController } from '@/hooks/useListController';
import { ResourceList } from '@/components/data/ResourceList';
import { EntitySelect, type EntityOption } from '@/components/forms/EntitySelect';
import { Select, DatePicker, Button, EmptyState, type Column } from '@/components/ui';
import { useToast } from '@/components/ui/Toast';
import { reportsService, SALES_REPORTS, type SalesReportKey, type TabularRow } from '@/services/reports.service';
import { technicianOptions } from '@/features/shared/pickers';
import { formatDateTime, humanizeEnum } from '@/lib/format';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const MONEY_HINT = /(amount|total|price|commission|discount|paid|value|subtotal|tax)/i;

const SALE_STATUSES = ['DRAFT', 'CONFIRMED', 'INVOICED', 'HANDED_OVER', 'CANCELLED'];
const COMMISSION_STATUSES = ['PENDING', 'ELIGIBLE', 'APPROVED', 'PAID', 'REVERSED', 'HELD'];
const FIELD_STATUSES = ['SCHEDULED', 'EN_ROUTE', 'REACHED', 'IN_PROGRESS', 'DONE', 'ABORTED'];

function statusesFor(key: SalesReportKey): string[] {
  if (key === 'commission') return COMMISSION_STATUSES;
  if (key === 'field-service-status') return FIELD_STATUSES;
  return SALE_STATUSES;
}

function renderCell(key: string, value: TabularRow[string]): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'string' && ISO_DATE.test(value)) return formatDateTime(value);
  if (MONEY_HINT.test(key) && (typeof value === 'number' || (typeof value === 'string' && value !== '' && !Number.isNaN(Number(value))))) {
    return `₹${Number(value).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
  }
  return String(value);
}

/** The seven sales / commission / field-service reports, permission-gated. */
export function SalesReports() {
  const { session } = useAuth();
  const available = useMemo(() => {
    const perms = session?.permissions ?? [];
    return (Object.keys(SALES_REPORTS) as SalesReportKey[]).filter((k) => hasPermission(perms, SALES_REPORTS[k].permission));
  }, [session?.permissions]);
  const [reportKey, setReportKey] = useState<SalesReportKey | ''>(available[0] ?? '');

  if (available.length === 0) {
    return <EmptyState title="No sales reports available" description="You don't have permission to view these reports." />;
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="w-full sm:w-80">
        <Select
          label="Report"
          options={available.map((k) => ({ value: k, label: SALES_REPORTS[k].label }))}
          value={reportKey}
          onChange={(e) => setReportKey(e.target.value as SalesReportKey)}
        />
      </div>
      {reportKey && <SalesReportPanel key={reportKey} reportKey={reportKey} />}
    </div>
  );
}

function SalesReportPanel({ reportKey }: { reportKey: SalesReportKey }) {
  const toast = useToast();
  const [exporting, setExporting] = useState(false);
  const [techOpt, setTechOpt] = useState<EntityOption | null>(null);

  const controller = useListController<TabularRow>(
    (q) => reportsService.salesReport(reportKey, q as Record<string, string | number | undefined>),
    { searchable: false, pageSize: 20 },
  );

  const columns: Column<TabularRow>[] = useMemo(() => {
    const sample = controller.rows[0];
    if (!sample) return [];
    return Object.keys(sample).map((k, i) => ({
      key: k,
      header: humanizeEnum(k),
      primary: i === 0,
      hideOnMobile: i > 2,
      align: MONEY_HINT.test(k) ? ('right' as const) : undefined,
      render: (row: TabularRow) => renderCell(k, row[k]),
    }));
  }, [controller.rows]);

  async function onExport() {
    setExporting(true);
    try {
      await reportsService.salesExportCsv(reportKey, controller.filters as Record<string, string>);
      toast.success('Export started', 'Your CSV download should begin shortly.');
    } catch {
      toast.error('Export failed', 'Could not generate the CSV. Please try again.');
    } finally {
      setExporting(false);
    }
  }

  const filters = (
    <>
      <DatePicker
        aria-label="From date"
        value={controller.filters.from ?? ''}
        onChange={(e) => controller.setFilter('from', e.target.value)}
        containerClassName="w-full sm:w-40"
      />
      <DatePicker
        aria-label="To date"
        value={controller.filters.to ?? ''}
        onChange={(e) => controller.setFilter('to', e.target.value)}
        containerClassName="w-full sm:w-40"
      />
      <Select
        aria-label="Status"
        options={statusesFor(reportKey).map((s) => ({ value: s, label: humanizeEnum(s) }))}
        placeholder="All statuses"
        value={controller.filters.status ?? ''}
        onChange={(e) => controller.setFilter('status', e.target.value)}
        containerClassName="w-full sm:w-44"
      />
      <div className="w-full sm:w-56">
        <EntitySelect
          placeholder="All technicians in scope…"
          value={controller.filters.technicianId ?? null}
          selected={techOpt}
          onChange={(v, opt) => {
            setTechOpt(opt);
            controller.setFilter('technicianId', v ?? '');
          }}
          fetchOptions={technicianOptions}
        />
      </div>
    </>
  );

  return (
    <ResourceList
      controller={controller}
      columns={columns.length ? columns : [{ key: '_', header: '—', render: () => '—' }]}
      rowKey={(r) => JSON.stringify(r)}
      searchable={false}
      filters={filters}
      actions={
        <Button variant="secondary" leftIcon={Download} onClick={onExport} loading={exporting} disabled={!controller.rows.length}>
          Export CSV
        </Button>
      }
      emptyTitle="No rows"
      emptyDescription="No records match the selected filters."
    />
  );
}
