import { api } from '@/lib/api-client';
import type { Paginated } from '@/types/api';
import type {
  ComplaintSummary,
  ClaimSummary,
  InventorySummary,
  TechnicianPerformance,
  AmcSummary,
} from '@/types/domain';

/** A row of any tabular report is an open string/number/boolean map. */
export type TabularRow = Record<string, string | number | boolean | null>;

/** The eight reference tabular reports, keyed by their backend route segment. */
export const TABULAR_REPORTS = {
  'complaint-list': 'Complaint Report',
  'parts-used': 'Complaint Parts Used',
  'engineer-attendance': 'Engineer Attendance',
  'engineer-issue': 'Engineer Issue (RGP)',
  'inward': 'Inward Report',
  'msl-requests': 'MSL Request Report',
  'part-pending': 'Part Pending Report',
  'transactions': 'Transaction Report',
} as const;

export type TabularReportKey = keyof typeof TABULAR_REPORTS;

/**
 * Sales / commission / field-service reports (additional scope). Each carries
 * the permission that gates it so the UI can show only what the user may read.
 * Sales & handover reports are SELF-scoped for technicians server-side;
 * commission is gated by commission:read; field-service by report:read.
 */
export const SALES_REPORTS = {
  'product-sales': { label: 'Product Sales', permission: 'sales:read' },
  'spare-parts-sales': { label: 'Spare-Parts Sales', permission: 'sales:read' },
  'technician-sales': { label: 'Technician Sales', permission: 'sales:read' },
  'discount-utilization': { label: 'Discount & Offer Utilisation', permission: 'sales:read' },
  commission: { label: 'Technician Commission', permission: 'commission:read' },
  'handover-status': { label: 'Item Handover Status', permission: 'sales:read' },
  'field-service-status': { label: 'Field-Service Status', permission: 'report:read' },
} as const;

export type SalesReportKey = keyof typeof SALES_REPORTS;

/**
 * Read-only reporting endpoints (all scope-filtered server-side). Paths and
 * query params match backend report.routes.js exactly.
 */
export const reportsService = {
  complaintSummary(params?: { branchId?: string; from?: string; to?: string }) {
    return api.get<ComplaintSummary>('/reports/complaints/summary', { query: params });
  },
  claimSummary(params?: { branchId?: string; year?: number; month?: number }) {
    return api.get<ClaimSummary>('/reports/claims/summary', { query: params });
  },
  inventorySummary(params?: { locationId?: string }) {
    return api.get<InventorySummary>('/reports/inventory/summary', { query: params });
  },
  technicianPerformance(params?: { branchId?: string }) {
    return api.get<TechnicianPerformance>('/reports/technicians/performance', { query: params });
  },
  amcSummary(params?: { branchId?: string }) {
    return api.get<AmcSummary>('/reports/amc/summary', { query: params });
  },

  /** Fetch one tabular report as paginated JSON rows. */
  tabular(key: TabularReportKey, params?: Record<string, string | number | undefined>): Promise<Paginated<TabularRow>> {
    return api.list<TabularRow>(`/reports/${key}`, params);
  },

  /** Download the same (scope-filtered) rows as a CSV file. */
  exportCsv(key: TabularReportKey, params?: Record<string, string | number | undefined>): Promise<void> {
    const today = new Date().toISOString().slice(0, 10);
    return api.download(`/reports/${key}`, { ...params, format: 'csv' }, `${key}-${today}.csv`);
  },

  /** Fetch one sales/commission/field-service report as paginated JSON rows. */
  salesReport(key: SalesReportKey, params?: Record<string, string | number | undefined>): Promise<Paginated<TabularRow>> {
    return api.list<TabularRow>(`/reports/${key}`, params);
  },

  /** Download a sales/commission/field-service report as CSV. */
  salesExportCsv(key: SalesReportKey, params?: Record<string, string | number | undefined>): Promise<void> {
    const today = new Date().toISOString().slice(0, 10);
    return api.download(`/reports/${key}`, { ...params, format: 'csv' }, `${key}-${today}.csv`);
  },
};
