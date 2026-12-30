import { reportService } from './report.service.js';
import { tabularReportService as t } from './tabular.service.js';
import { salesReportService as s } from './salesReports.service.js';
import { sendSuccess, paginationMeta } from '../../lib/apiResponse.js';
import { toCsv } from '../../lib/csv.js';

/**
 * Render a tabular report result either as the paginated JSON envelope or, when
 * ?format=csv is requested, as an RFC-4180 CSV download. The same rows and the
 * same scope filter back both, so an export can never reveal more than the table.
 */
function renderTabular(req, res, result, filename) {
  if (req.validatedQuery?.format === 'csv') {
    const csv = toCsv(result.rows, result.csvColumns);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}-${new Date().toISOString().slice(0, 10)}.csv"`);
    return res.status(200).send(csv);
  }
  return sendSuccess(res, result.rows, {
    meta: paginationMeta({ total: result.total, page: result.page, pageSize: result.pageSize }),
  });
}

export const reportController = {
  // Phase-1 summary dashboards (unchanged)
  async complaints(req, res) {
    sendSuccess(res, await reportService.complaintSummary(req.user, req.validatedQuery));
  },
  async claims(req, res) {
    sendSuccess(res, await reportService.claimSummary(req.user, req.validatedQuery));
  },
  async inventory(req, res) {
    sendSuccess(res, await reportService.inventorySummary(req.user, req.validatedQuery));
  },
  async technicians(req, res) {
    sendSuccess(res, await reportService.technicianPerformance(req.user, req.validatedQuery));
  },
  async amc(req, res) {
    sendSuccess(res, await reportService.amcSummary(req.user, req.validatedQuery));
  },

  // The eight reference tabular reports
  async complaintList(req, res) {
    renderTabular(req, res, await t.complaintList(req.user, req.validatedQuery), 'complaint-report');
  },
  async partsUsed(req, res) {
    renderTabular(req, res, await t.partsUsed(req.user, req.validatedQuery), 'complaint-parts-used');
  },
  async attendance(req, res) {
    renderTabular(req, res, await t.attendance(req.user, req.validatedQuery), 'engineer-attendance');
  },
  async engineerIssue(req, res) {
    renderTabular(req, res, await t.engineerIssue(req.user, req.validatedQuery), 'engineer-issue');
  },
  async inward(req, res) {
    renderTabular(req, res, await t.inward(req.user, req.validatedQuery), 'inward-report');
  },
  async mslRequests(req, res) {
    renderTabular(req, res, await t.mslRequests(req.user, req.validatedQuery), 'msl-request');
  },
  async partPending(req, res) {
    renderTabular(req, res, await t.partPending(req.user, req.validatedQuery), 'part-pending');
  },
  async transactions(req, res) {
    renderTabular(req, res, await t.transactions(req.user, req.validatedQuery), 'transaction-report');
  },

  // Sales / commission / field-service reports (additional scope)
  async productSales(req, res) {
    renderTabular(req, res, await s.productSales(req.user, req.validatedQuery), 'product-sales');
  },
  async partsSales(req, res) {
    renderTabular(req, res, await s.partsSales(req.user, req.validatedQuery), 'spare-parts-sales');
  },
  async technicianSales(req, res) {
    renderTabular(req, res, await s.technicianSales(req.user, req.validatedQuery), 'technician-sales');
  },
  async discountUtilization(req, res) {
    renderTabular(req, res, await s.discountUtilization(req.user, req.validatedQuery), 'discount-utilization');
  },
  async commission(req, res) {
    renderTabular(req, res, await s.commission(req.user, req.validatedQuery), 'commission');
  },
  async handoverStatus(req, res) {
    renderTabular(req, res, await s.handoverStatus(req.user, req.validatedQuery), 'handover-status');
  },
  async fieldServiceStatus(req, res) {
    renderTabular(req, res, await s.fieldServiceStatus(req.user, req.validatedQuery), 'field-service-status');
  },
};

export default reportController;
