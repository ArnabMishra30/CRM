/**
 * Reporting routes (read-only). Permissions:
 *   report:read     operational summaries + the eight reference tabular reports
 *   finance:read    claim/payout summary (financial)
 * All aggregates and tables are scope-filtered in the service. Every tabular
 * report also accepts ?format=csv to download the same (scope-filtered) rows.
 */
import { Router } from 'express';
import { reportController as c } from './report.controller.js';
import * as v from './report.validators.js';
import { validate } from '../../middlewares/validate.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { requirePermission } from '../../middlewares/authorize.js';
import { asyncHandler } from '../../lib/asyncHandler.js';

export const reportRouter = Router();
reportRouter.use(authenticate);
const P = requirePermission;

/* Phase-1 summary dashboards */
reportRouter.get('/complaints/summary', P('report:read'), validate(v.complaintSummarySchema), asyncHandler(c.complaints));
reportRouter.get('/claims/summary', P('finance:read'), validate(v.claimSummarySchema), asyncHandler(c.claims));
reportRouter.get('/inventory/summary', P('report:read'), validate(v.inventorySummarySchema), asyncHandler(c.inventory));
reportRouter.get('/technicians/performance', P('report:read'), validate(v.branchOnlySchema), asyncHandler(c.technicians));
reportRouter.get('/amc/summary', P('report:read'), validate(v.branchOnlySchema), asyncHandler(c.amc));

/* The eight reference tabular reports */
reportRouter.get('/complaint-list', P('report:read'), validate(v.complaintListSchema), asyncHandler(c.complaintList));
reportRouter.get('/parts-used', P('report:read'), validate(v.partsUsedSchema), asyncHandler(c.partsUsed));
reportRouter.get('/engineer-attendance', P('report:read'), validate(v.attendanceSchema), asyncHandler(c.attendance));
reportRouter.get('/engineer-issue', P('report:read'), validate(v.engineerIssueSchema), asyncHandler(c.engineerIssue));
reportRouter.get('/inward', P('report:read'), validate(v.inwardSchema), asyncHandler(c.inward));
reportRouter.get('/msl-requests', P('report:read'), validate(v.mslRequestSchema), asyncHandler(c.mslRequests));
reportRouter.get('/part-pending', P('report:read'), validate(v.partPendingSchema), asyncHandler(c.partPending));
reportRouter.get('/transactions', P('report:read'), validate(v.transactionSchema), asyncHandler(c.transactions));

/* Sales / commission / field-service reports (additional scope). Sales & handover
 * reports are scope-limited for technicians (own records only); commission is
 * gated by commission:read and SELF-scoped; field-service by report:read. */
reportRouter.get('/product-sales', P('sales:read'), validate(v.productSalesSchema), asyncHandler(c.productSales));
reportRouter.get('/spare-parts-sales', P('sales:read'), validate(v.partsSalesSchema), asyncHandler(c.partsSales));
reportRouter.get('/technician-sales', P('sales:read'), validate(v.technicianSalesSchema), asyncHandler(c.technicianSales));
reportRouter.get('/discount-utilization', P('sales:read'), validate(v.discountUtilizationSchema), asyncHandler(c.discountUtilization));
reportRouter.get('/commission', P('commission:read'), validate(v.commissionReportSchema), asyncHandler(c.commission));
reportRouter.get('/handover-status', P('sales:read'), validate(v.handoverStatusSchema), asyncHandler(c.handoverStatus));
reportRouter.get('/field-service-status', P('report:read'), validate(v.fieldServiceStatusSchema), asyncHandler(c.fieldServiceStatus));

export default reportRouter;
