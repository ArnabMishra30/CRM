import { claimService } from './claim.service.js';
import { invoiceService } from './invoice.service.js';
import { sendSuccess, sendCreated, paginationMeta } from '../../lib/apiResponse.js';
import { auditContextFromRequest } from '../../lib/audit.js';

const ac = (req) => auditContextFromRequest(req);

export const claimController = {
  // Claims
  async createEligible(req, res) {
    sendCreated(res, await claimService.createEligible(ac(req), req.user, req.body.complaintId));
  },
  async list(req, res) {
    const { rows, total, page, pageSize } = await claimService.list(req.user, req.validatedQuery);
    sendSuccess(res, rows, { meta: paginationMeta({ total, page, pageSize }) });
  },
  async get(req, res) {
    sendSuccess(res, await claimService.getById(req.user, req.params.id));
  },
  async submit(req, res) {
    sendSuccess(res, await claimService.submit(ac(req), req.user, req.params.id));
  },
  async ssiApprove(req, res) {
    sendSuccess(res, await claimService.ssiApprove(ac(req), req.user, req.params.id));
  },
  async ssiReject(req, res) {
    sendSuccess(res, await claimService.ssiReject(ac(req), req.user, req.params.id, req.body));
  },
  async resubmit(req, res) {
    sendSuccess(res, await claimService.resubmit(ac(req), req.user, req.params.id, req.body));
  },
  async markClaimed(req, res) {
    sendSuccess(res, await claimService.markClaimed(ac(req), req.user, req.params.id));
  },
  async exclude(req, res) {
    sendSuccess(res, await claimService.exclude(ac(req), req.user, req.params.id, req.body));
  },

  // Financial documents
  async listProformas(req, res) {
    const { rows, total, page, pageSize } = await invoiceService.listProformas(req.user, req.validatedQuery);
    sendSuccess(res, rows, { meta: paginationMeta({ total, page, pageSize }) });
  },
  async getProforma(req, res) {
    sendSuccess(res, await invoiceService.getProforma(req.user, req.params.proformaInvoiceId));
  },
  async listInvoices(req, res) {
    const { rows, total, page, pageSize } = await invoiceService.listTaxInvoices(req.user, req.validatedQuery);
    sendSuccess(res, rows, { meta: paginationMeta({ total, page, pageSize }) });
  },
  async generateProforma(req, res) {
    sendCreated(res, await invoiceService.generateProforma(ac(req), req.user, req.body));
  },
  async issueInvoice(req, res) {
    sendCreated(res, await invoiceService.issueTaxInvoice(ac(req), req.user, req.params.proformaInvoiceId, req.body));
  },
  async reviseInvoice(req, res) {
    sendCreated(res, await invoiceService.reviseTaxInvoice(ac(req), req.user, req.params.taxInvoiceId, req.body));
  },
  async getInvoice(req, res) {
    sendSuccess(res, await invoiceService.getInvoice(req.user, req.params.taxInvoiceId));
  },
  async creditNote(req, res) {
    sendCreated(res, await invoiceService.issueCreditNote(ac(req), req.user, req.params.taxInvoiceId, req.body));
  },
  async payment(req, res) {
    sendCreated(res, await invoiceService.recordPayment(ac(req), req.user, req.params.taxInvoiceId, req.body));
  },
};

export default claimController;
