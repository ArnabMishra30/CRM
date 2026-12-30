import { inventoryService } from './inventory.service.js';
import { sendSuccess, sendCreated, paginationMeta } from '../../lib/apiResponse.js';
import { auditContextFromRequest } from '../../lib/audit.js';

const ac = (req) => auditContextFromRequest(req);

export const inventoryController = {
  async createLocation(req, res) {
    sendCreated(res, await inventoryService.createLocation(ac(req), req.user, req.body));
  },
  async createSparePart(req, res) {
    sendCreated(res, await inventoryService.createSparePart(ac(req), req.user, req.body));
  },
  async listSpareParts(req, res) {
    const { rows, total, page, pageSize } = await inventoryService.listSpareParts(req.user, req.validatedQuery);
    sendSuccess(res, rows, { meta: paginationMeta({ total, page, pageSize }) });
  },

  async inward(req, res) {
    sendCreated(res, await inventoryService.recordInward(ac(req), req.user, req.body));
  },
  async transfer(req, res) {
    sendCreated(res, await inventoryService.transfer(ac(req), req.user, req.body));
  },
  async adjust(req, res) {
    sendCreated(res, await inventoryService.adjust(ac(req), req.user, req.body));
  },
  async consumePart(req, res) {
    sendSuccess(res, await inventoryService.consumePartRequest(ac(req), req.user, req.params.partRequestId, req.body));
  },
  async issueToTechnician(req, res) {
    sendCreated(res, await inventoryService.issueToTechnician(ac(req), req.user, req.body));
  },
  async returnFromTechnician(req, res) {
    sendCreated(res, await inventoryService.returnFromTechnician(ac(req), req.user, req.body));
  },
  async defectiveReceive(req, res) {
    sendCreated(res, await inventoryService.defectiveReceive(ac(req), req.user, req.body));
  },
  async changeCondition(req, res) {
    sendCreated(res, await inventoryService.changeCondition(ac(req), req.user, req.body));
  },

  async listLocations(req, res) {
    sendSuccess(res, { locations: await inventoryService.listLocations(req.user, req.validatedQuery) });
  },
  async listReconciliations(req, res) {
    const { rows, total, page, pageSize } = await inventoryService.listReconciliations(req.user, req.validatedQuery);
    sendSuccess(res, rows, { meta: paginationMeta({ total, page, pageSize }) });
  },
  async listPartRequests(req, res) {
    const { rows, total, page, pageSize } = await inventoryService.listPartRequests(req.user, req.validatedQuery);
    sendSuccess(res, rows, { meta: paginationMeta({ total, page, pageSize }) });
  },

  async balances(req, res) {
    sendSuccess(res, { balances: await inventoryService.balances(req.user, req.validatedQuery) });
  },
  async movements(req, res) {
    const { rows, total, page, pageSize } = await inventoryService.movements(req.user, req.validatedQuery);
    sendSuccess(res, rows, { meta: paginationMeta({ total, page, pageSize }) });
  },

  async openRecon(req, res) {
    sendCreated(res, await inventoryService.openReconciliation(ac(req), req.user, req.body));
  },
  async addCount(req, res) {
    sendCreated(res, await inventoryService.addReconciliationCount(ac(req), req.user, req.params.reconciliationId, req.body));
  },
  async closeRecon(req, res) {
    sendSuccess(res, await inventoryService.closeReconciliation(ac(req), req.user, req.params.reconciliationId));
  },
};

export default inventoryController;
