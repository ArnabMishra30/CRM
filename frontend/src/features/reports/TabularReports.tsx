'use client';

import { useMemo, useState } from 'react';
import { Download, SlidersHorizontal } from 'lucide-react';
import { useListController } from '@/hooks/useListController';
import { ResourceList } from '@/components/data/ResourceList';
import { EntitySelect, type EntityOption } from '@/components/forms/EntitySelect';
import { Select, DatePicker, Input, Button, type Column } from '@/components/ui';
import { useToast } from '@/components/ui/Toast';
import { reportsService, TABULAR_REPORTS, type TabularReportKey, type TabularRow } from '@/services/reports.service';
import { inventoryLocationOptions } from '@/features/shared/pickers';
import { formatDateTime, humanizeEnum } from '@/lib/format';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

/** Reports whose rows are movement-based and accept a location filter. */
const LOCATION_REPORTS: TabularReportKey[] = ['parts-used', 'engineer-issue', 'inward', 'transactions'];
/** Transaction report requires a location. */
const LOCATION_REQUIRED: TabularReportKey[] = ['transactions'];

function renderCell(value: TabularRow[string]): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'string' && ISO_DATE.test(value)) return formatDateTime(value);
  return String(value);
}

export function TabularReports() {
  const [reportKey, setReportKey] = useState<TabularReportKey>('complaint-list');
  const reportOptions = Object.entries(TABULAR_REPORTS).map(([value, label]) => ({ value, label }));

  return (
    <div className="flex flex-col gap-4">
      <div className="w-full sm:w-80">
        <Select
          label="Report"
          options={reportOptions}
          value={reportKey}
          onChange={(e) => setReportKey(e.target.value as TabularReportKey)}
        />
      </div>
      {/* Remount per report so each gets a fresh list controller + filters. */}
      <TabularReportPanel key={reportKey} reportKey={reportKey} />
    </div>
  );
}

function TabularReportPanel({ reportKey }: { reportKey: TabularReportKey }) {
  const toast = useToast();
  const [exporting, setExporting] = useState(false);
  const [locOpt, setLocOpt] = useState<EntityOption | null>(null);

  const controller = useListController<TabularRow>(
    (q) => reportsService.tabular(reportKey, q as Record<string, string | number | undefined>),
    { searchable: false, pageSize: 20 },
  );

  // Columns are derived from the row shape the backend returns for this report.
  const columns: Column<TabularRow>[] = useMemo(() => {
    const sample = controller.rows[0];
    if (!sample) return [];
    return Object.keys(sample).map((k, i) => ({
      key: k,
      header: humanizeEnum(k),
      primary: i === 0,
      hideOnMobile: i > 2,
      render: (row: TabularRow) => renderCell(row[k]),
    }));
  }, [controller.rows]);

  const needsLocation = LOCATION_REPORTS.includes(reportKey);
  const locationRequired = LOCATION_REQUIRED.includes(reportKey);
  const showDateBy = reportKey === 'complaint-list' || reportKey === 'engineer-issue';
  const dateByOptions =
    reportKey === 'complaint-list'
      ? [
          { value: 'OPEN', label: 'By opened date' },
          { value: 'CLOSE', label: 'By closed date' },
          { value: 'TAT', label: 'By SLA due' },
        ]
      : [
          { value: 'CHALLAN', label: 'By dispatch date' },
          { value: 'RECEIVE', label: 'By receive date' },
        ];

  async function onExport() {
    setExporting(true);
    try {
      await reportsService.exportCsv(reportKey, controller.filters as Record<string, string>);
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
      {showDateBy && (
        <Select
          aria-label="Date basis"
          options={dateByOptions}
          value={controller.filters.dateBy ?? dateByOptions[0].value}
          onChange={(e) => controller.setFilter('dateBy', e.target.value)}
          containerClassName="w-full sm:w-44"
        />
      )}
      {needsLocation && (
        <div className="w-full sm:w-56">
          <EntitySelect
            placeholder={locationRequired ? 'Select a location (required)…' : 'All locations in scope…'}
            value={controller.filters.locationId ?? null}
            selected={locOpt}
            onChange={(v, opt) => {
              setLocOpt(opt);
              controller.setFilter('locationId', v ?? '');
            }}
            fetchOptions={inventoryLocationOptions}
          />
        </div>
      )}
      {(reportKey === 'complaint-list' || reportKey === 'msl-requests' || reportKey === 'part-pending') && (
        <Input
          aria-label="Status"
          placeholder="Status (optional)"
          value={controller.filters.status ?? ''}
          onChange={(e) => controller.setFilter('status', e.target.value)}
          containerClassName="w-full sm:w-40"
        />
      )}
    </>
  );

  if (locationRequired && !controller.filters.locationId) {
    // Transaction report needs a location before it will return rows.
    return (
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end gap-2">{filters}</div>
        <div className="rounded-md border border-dashed border-border p-6 text-center text-sm text-ink-muted">
          <SlidersHorizontal className="mx-auto mb-2 h-5 w-5" aria-hidden />
          Select a location to run the Transaction Report.
        </div>
      </div>
    );
  }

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
