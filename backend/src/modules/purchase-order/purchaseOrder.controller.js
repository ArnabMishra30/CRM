import { purchaseOrderService } from './purchaseOrder.service.js';
import { sendSuccess, sendCreated, paginationMeta } from '../../lib/apiResponse.js';
import { auditContextFromRequest } from '../../lib/audit.js';

const ac = (req) => auditContextFromRequest(req);

export const purchaseOrderController = {
  async create(req, res) {
    sendCreated(res, await purchaseOrderService.create(ac(req), req.user, req.body));
  },
  async submit(req, res) {
    sendSuccess(res, await purchaseOrderService.submit(ac(req), req.user, req.params.id));
  },
  async approve(req, res) {
    sendSuccess(res, await purchaseOrderService.approve(ac(req), req.user, req.params.id));
  },
  async cancel(req, res) {
    sendSuccess(res, await purchaseOrderService.cancel(ac(req), req.user, req.params.id, req.body));
  },
  async receive(req, res) {
    sendSuccess(res, await purchaseOrderService.receive(ac(req), req.user, req.params.id, req.body));
  },
  async list(req, res) {
    const { rows, total, page, pageSize } = await purchaseOrderService.list(req.user, req.validatedQuery);
    sendSuccess(res, rows, { meta: paginationMeta({ total, page, pageSize }) });
  },
  async get(req, res) {
    sendSuccess(res, await purchaseOrderService.get(req.user, req.params.id));
  },
};

export default purchaseOrderController;
