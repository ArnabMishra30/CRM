import { quotationService } from './quotation.service.js';
import { saleService } from './sale.service.js';
import { sendSuccess, sendCreated, paginationMeta } from '../../lib/apiResponse.js';
import { auditContextFromRequest } from '../../lib/audit.js';

const ac = (req) => auditContextFromRequest(req);

export const salesController = {
  // Quotations
  async listQuotations(req, res) {
    const { rows, total, page, pageSize } = await quotationService.list(req.user, req.validatedQuery);
    sendSuccess(res, rows, { meta: paginationMeta({ total, page, pageSize }) });
  },
  async createQuotation(req, res) {
    sendCreated(res, await quotationService.create(ac(req), req.user, req.body));
  },
  async getQuotation(req, res) {
    sendSuccess(res, await quotationService.getById(req.user, req.params.id));
  },
  async updateQuotation(req, res) {
    sendSuccess(res, await quotationService.update(ac(req), req.user, req.params.id, req.body));
  },
  async presentQuotation(req, res) {
    sendSuccess(res, await quotationService.present(ac(req), req.user, req.params.id));
  },
  async acceptQuotation(req, res) {
    sendSuccess(res, await quotationService.accept(ac(req), req.user, req.params.id, req.body));
  },
  async rejectQuotation(req, res) {
    sendSuccess(res, await quotationService.reject(ac(req), req.user, req.params.id, req.body));
  },

  // Sales
  async listSales(req, res) {
    const { rows, total, page, pageSize } = await saleService.list(req.user, req.validatedQuery);
    sendSuccess(res, rows, { meta: paginationMeta({ total, page, pageSize }) });
  },
  async createSale(req, res) {
    sendCreated(res, await saleService.create(ac(req), req.user, req.body));
  },
  async getSale(req, res) {
    sendSuccess(res, await saleService.getById(req.user, req.params.id));
  },
  async addSaleLines(req, res) {
    sendSuccess(res, await saleService.addLines(ac(req), req.user, req.params.id, req.body));
  },
  async removeSaleLine(req, res) {
    sendSuccess(res, await saleService.removeLine(ac(req), req.user, req.params.id, req.params.lineId));
  },
  async confirmSale(req, res) {
    sendSuccess(res, await saleService.confirm(ac(req), req.user, req.params.id, req.body));
  },
  async invoiceSale(req, res) {
    sendSuccess(res, await saleService.invoice(ac(req), req.user, req.params.id, req.body));
  },
  async paySale(req, res) {
    sendCreated(res, await saleService.recordPayment(ac(req), req.user, req.params.id, req.body));
  },
  async handoverSale(req, res) {
    sendCreated(res, await saleService.handover(ac(req), req.user, req.params.id, req.body));
  },
  async cancelSale(req, res) {
    sendSuccess(res, await saleService.cancel(ac(req), req.user, req.params.id, req.body));
  },
};

export default salesController;
