import { amcService } from './amc.service.js';
import { sendSuccess, sendCreated, paginationMeta } from '../../lib/apiResponse.js';
import { auditContextFromRequest } from '../../lib/audit.js';

const ac = (req) => auditContextFromRequest(req);

export const amcController = {
  async plans(_req, res) {
    sendSuccess(res, { plans: await amcService.listPlans() });
  },

  async eligibility(req, res) {
    sendSuccess(res, await amcService.checkEligibility(req.user, req.validatedQuery));
  },
  async listExpiring(req, res) {
    const q = req.validatedQuery;
    const { rows, total, page, pageSize } = await amcService.listExpiring(req.user, { days: q.days ?? 30, page: q.page, pageSize: q.pageSize });
    sendSuccess(res, rows, { meta: paginationMeta({ total, page, pageSize }) });
  },

  async createLead(req, res) {
    sendCreated(res, await amcService.createLead(ac(req), req.user, req.body));
  },
  async leadStatus(req, res) {
    sendSuccess(res, await amcService.updateLeadStatus(ac(req), req.user, req.params.leadId, req.body));
  },

  async listLeads(req, res) {
    const { rows, total, page, pageSize } = await amcService.listLeads(req.user, req.validatedQuery);
    sendSuccess(res, rows, { meta: paginationMeta({ total, page, pageSize }) });
  },
  async listOrders(req, res) {
    const { rows, total, page, pageSize } = await amcService.listOrders(req.user, req.validatedQuery);
    sendSuccess(res, rows, { meta: paginationMeta({ total, page, pageSize }) });
  },
  async getOrder(req, res) {
    sendSuccess(res, await amcService.getOrder(req.user, req.params.orderId));
  },
  async createOrder(req, res) {
    sendCreated(res, await amcService.createOrder(ac(req), req.user, req.body));
  },
  async orderTransition(req, res) {
    sendSuccess(res, await amcService.transitionOrder(ac(req), req.user, req.params.orderId, req.body.toStatus));
  },
  async orderPayment(req, res) {
    sendSuccess(res, await amcService.setOrderPayment(ac(req), req.user, req.params.orderId, req.body));
  },

  async sellContract(req, res) {
    sendCreated(res, await amcService.sellContract(ac(req), req.user, req.body));
  },
  async listContracts(req, res) {
    const { rows, total, page, pageSize } = await amcService.listContracts(req.user, req.validatedQuery);
    sendSuccess(res, rows, { meta: paginationMeta({ total, page, pageSize }) });
  },
  async getContract(req, res) {
    sendSuccess(res, await amcService.getContract(req.user, req.params.id));
  },
  async contractTransition(req, res) {
    sendSuccess(res, await amcService.transitionContract(ac(req), req.user, req.params.id, req.body.toStatus, { note: req.body.note }));
  },
  async contractPayment(req, res) {
    sendSuccess(res, await amcService.setContractPayment(ac(req), req.user, req.params.id, req.body));
  },
  async renewContract(req, res) {
    sendCreated(res, await amcService.renewContract(ac(req), req.user, req.params.id, req.body));
  },
};

export default amcController;
