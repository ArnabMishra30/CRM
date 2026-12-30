import { financeConfigService as svc } from './financeConfig.service.js';
import { auditContextFromRequest } from '../../lib/audit.js';
import { sendSuccess, sendCreated } from '../../lib/apiResponse.js';

export const financeConfigController = {
  // Billing entities
  async listBillingEntities(req, res) {
    return sendSuccess(res, { billingEntities: await svc.listBillingEntities() });
  },
  async createBillingEntity(req, res) {
    return sendCreated(res, await svc.createBillingEntity(auditContextFromRequest(req), req.body));
  },
  async updateBillingEntity(req, res) {
    return sendSuccess(res, await svc.updateBillingEntity(auditContextFromRequest(req), req.params.id, req.body));
  },
  async getInvoiceSettings(req, res) {
    return sendSuccess(res, { billingEntity: await svc.getInvoiceSettings() });
  },

  // GST configs
  async listGstConfigs(req, res) {
    return sendSuccess(res, { gstTaxConfigs: await svc.listGstConfigs() });
  },
  async createGstConfig(req, res) {
    return sendCreated(res, await svc.createGstConfig(auditContextFromRequest(req), req.body));
  },
  async updateGstConfig(req, res) {
    return sendSuccess(res, await svc.updateGstConfig(auditContextFromRequest(req), req.params.id, req.body));
  },

  // Payout matrix
  async listMatrices(req, res) {
    return sendSuccess(res, { matrices: await svc.listMatrices() });
  },
  async getMatrix(req, res) {
    return sendSuccess(res, await svc.getMatrix(req.params.id));
  },
  async createMatrix(req, res) {
    return sendCreated(res, await svc.createMatrix(auditContextFromRequest(req), req.user, req.body));
  },
  async updateMatrix(req, res) {
    return sendSuccess(res, await svc.updateMatrix(auditContextFromRequest(req), req.params.id, req.body));
  },
  async addRule(req, res) {
    return sendCreated(res, await svc.addRule(auditContextFromRequest(req), req.params.id, req.body));
  },
  async updateRule(req, res) {
    return sendSuccess(res, await svc.updateRule(auditContextFromRequest(req), req.params.ruleId, req.body));
  },
  async deleteRule(req, res) {
    return sendSuccess(res, await svc.deleteRule(auditContextFromRequest(req), req.params.ruleId));
  },
  async validateMatrix(req, res) {
    return sendSuccess(res, await svc.validateMatrix(req.params.id));
  },
  async activateMatrix(req, res) {
    return sendSuccess(res, await svc.activateMatrix(auditContextFromRequest(req), req.user, req.params.id));
  },
  async archiveMatrix(req, res) {
    return sendSuccess(res, await svc.archiveMatrix(auditContextFromRequest(req), req.params.id));
  },
};

export default financeConfigController;
