import { commissionService } from './commission.service.js';
import { sendSuccess, sendCreated, paginationMeta } from '../../lib/apiResponse.js';
import { auditContextFromRequest } from '../../lib/audit.js';

const ac = (req) => auditContextFromRequest(req);

export const commissionController = {
  async listRules(req, res) {
    const { rows, total, page, pageSize } = await commissionService.listRules(req.validatedQuery);
    sendSuccess(res, rows, { meta: paginationMeta({ total, page, pageSize }) });
  },
  async getRule(req, res) {
    sendSuccess(res, await commissionService.getRule(req.params.id));
  },
  async createRule(req, res) {
    sendCreated(res, await commissionService.createRule(ac(req), req.user, req.body));
  },
  async updateRule(req, res) {
    sendSuccess(res, await commissionService.updateRule(ac(req), req.params.id, req.body));
  },
  async activateRule(req, res) {
    sendSuccess(res, await commissionService.activateRule(ac(req), req.params.id));
  },
  async deactivateRule(req, res) {
    sendSuccess(res, await commissionService.deactivateRule(ac(req), req.params.id));
  },

  async listEntries(req, res) {
    const { rows, total, page, pageSize } = await commissionService.listEntries(req.user, req.validatedQuery);
    sendSuccess(res, rows, { meta: paginationMeta({ total, page, pageSize }) });
  },
  async summary(req, res) {
    sendSuccess(res, await commissionService.summary(req.user, req.validatedQuery));
  },
  async earningsView(req, res) {
    sendSuccess(res, await commissionService.technicianEarnings(req.user, req.validatedQuery));
  },
  async createEarning(req, res) {
    sendCreated(res, await commissionService.createManualEarning(ac(req), req.user, req.body));
  },
  async markEligible(req, res) {
    sendSuccess(res, await commissionService.markEligible(ac(req), req.params.id));
  },
  async approve(req, res) {
    sendSuccess(res, await commissionService.approve(ac(req), req.user, req.params.id));
  },
  async pay(req, res) {
    sendSuccess(res, await commissionService.pay(ac(req), req.params.id, req.body));
  },
  async hold(req, res) {
    sendSuccess(res, await commissionService.hold(ac(req), req.params.id, req.body));
  },
};

export default commissionController;
