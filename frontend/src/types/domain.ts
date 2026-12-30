/**
 * Domain response shapes consumed by the first dashboards. Each mirrors the
 * real backend report/list payloads (see backend report.service.js and
 * complaint.repository.js) — fields are not invented.
 */

/** GET /reports/complaints/summary */
export interface ComplaintSummary {
  total: number;
  open: number;
  slaBreached: number;
  byStatus: Record<string, number>;
  byPriority: Record<string, number>;
}

/** GET /reports/claims/summary */
export interface ClaimSummary {
  totalClaims: number;
  totalPayout: string; // decimal string
  byStatus: Array<{ status: string; count: number; payout: string }>;
}

/** GET /reports/inventory/summary */
export interface InventorySummary {
  byCondition: Array<{ condition: string; quantity: number; reserved: number }>;
  zeroOrNegativeLines: number;
}

/** GET /reports/technicians/performance */
export interface TechnicianPerformance {
  byStanding: Record<string, number>;
}

/** GET /reports/amc/summary */
export interface AmcSummary {
  byStatus: Record<string, number>;
  expiringIn30Days: number;
}

export type ComplaintPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

/** A row from GET /complaints (COMPLAINT_INCLUDE shape). */
export interface ComplaintListItem {
  id: string;
  complaintNo: string;
  status: string;
  priority: ComplaintPriority;
  slaBreached: boolean;
  createdAt: string;
  slaResolutionDueAt: string | null;
  customer: {
    id: string;
    customerCode: string;
    fullName: string;
    primaryPhone: string | null;
  } | null;
  branch: { id: string; name: string } | null;
  currentAssignment: {
    technician: { id: string; code: string; userId: string | null } | null;
  } | null;
  slaPolicy: {
    id: string;
    name: string;
    responseMinutes: number | null;
    resolutionHours: number | null;
  } | null;
}
