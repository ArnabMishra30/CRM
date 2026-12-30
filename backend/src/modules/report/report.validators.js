import { z } from 'zod';
import { paginationQuerySchema } from '../../lib/pagination.js';

const id = z.string().min(1);

/* ---- Phase-1 summary dashboards (unchanged) ---- */
export const complaintSummarySchema = {
  query: z.object({ branchId: id.optional(), from: z.coerce.date().optional(), to: z.coerce.date().optional() }).default({}),
};
export const claimSummarySchema = {
  query: z.object({ branchId: id.optional(), year: z.coerce.number().int().optional(), month: z.coerce.number().int().min(1).max(12).optional() }).default({}),
};
export const inventorySummarySchema = {
  query: z.object({ locationId: id.optional() }).default({}),
};
export const branchOnlySchema = {
  query: z.object({ branchId: id.optional() }).default({}),
};

/* ---- The eight reference tabular reports ---- */
// Shared base: pagination + sort + a date window + CSV export flag.
const base = paginationQuerySchema.extend({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  format: z.enum(['json', 'csv']).default('json'),
});

// 1 — Complaint Report
export const complaintListSchema = {
  query: base.extend({
    dateBy: z.enum(['OPEN', 'CLOSE', 'TAT']).default('OPEN'),
    status: z.string().min(1).optional(),
    warrantyStatus: z.string().min(1).optional(),
    branchId: id.optional(),
    complaintTypeId: id.optional(),
    categoryId: id.optional(),
    brandId: id.optional(),
  }).default({}),
};

// 2 — Complaint Report Part Used
export const partsUsedSchema = {
  query: base.extend({
    sparePartId: id.optional(),
    warrantyStatus: z.string().min(1).optional(),
    branchId: id.optional(),
    locationId: id.optional(),
  }).default({}),
};

// 3 — Engineer Attendance Report
export const attendanceSchema = {
  query: base.extend({
    technicianId: id.optional(),
    branchId: id.optional(),
  }).default({}),
};

// 4 — Engineer Issue (RGP) Report
export const engineerIssueSchema = {
  query: base.extend({
    dateBy: z.enum(['CHALLAN', 'RECEIVE']).default('CHALLAN'),
    technicianId: id.optional(),
    locationId: id.optional(),
    mode: z.enum(['RGP', 'NRGP', 'NONE']).optional(),
  }).default({}),
};

// 5 — Inward Report
export const inwardSchema = {
  query: base.extend({
    locationId: id.optional(),
    sparePartId: id.optional(),
  }).default({}),
};

// 6 — MSL Request Report
export const mslRequestSchema = {
  query: base.extend({
    branchId: id.optional(),
    status: z.string().min(1).optional(),
    type: z.enum(['MSL', 'REORDER', 'MANUAL']).optional(),
  }).default({}),
};

// 7 — Part Pending Report
export const partPendingSchema = {
  query: base.extend({
    branchId: id.optional(),
    status: z.string().min(1).optional(),
  }).default({}),
};

// 8 — Transaction Report (location mandatory)
export const transactionSchema = {
  query: base.extend({
    locationId: id,
    type: z.string().min(1).optional(),
  }).default({}),
};

/* ---- Sales / commission / field-service reports (additional scope) ---- */
const salesStatus = z.enum(['DRAFT', 'CONFIRMED', 'INVOICED', 'HANDED_OVER', 'CANCELLED']).optional();
export const productSalesSchema = {
  query: base.extend({ branchId: id.optional(), technicianId: id.optional(), productModelId: id.optional(), status: salesStatus }).default({}),
};
export const partsSalesSchema = {
  query: base.extend({ branchId: id.optional(), technicianId: id.optional(), sparePartId: id.optional(), status: salesStatus }).default({}),
};
export const technicianSalesSchema = {
  query: base.extend({ branchId: id.optional(), technicianId: id.optional(), status: salesStatus }).default({}),
};
export const discountUtilizationSchema = {
  query: base.extend({ branchId: id.optional(), technicianId: id.optional(), status: salesStatus }).default({}),
};
export const commissionReportSchema = {
  query: base.extend({ technicianId: id.optional(), status: z.enum(['PENDING', 'ELIGIBLE', 'APPROVED', 'PAID', 'REVERSED', 'HELD']).optional() }).default({}),
};
export const handoverStatusSchema = {
  query: base.extend({ branchId: id.optional(), technicianId: id.optional(), status: salesStatus }).default({}),
};
export const fieldServiceStatusSchema = {
  query: base.extend({ technicianId: id.optional(), status: z.enum(['SCHEDULED', 'EN_ROUTE', 'REACHED', 'IN_PROGRESS', 'DONE', 'ABORTED']).optional() }).default({}),
};
