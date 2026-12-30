import { challanService } from './challan.service.js';
import { sendSuccess, sendCreated, paginationMeta } from '../../lib/apiResponse.js';
import { auditContextFromRequest } from '../../lib/audit.js';

const ac = (req) => auditContextFromRequest(req);

export const challanController = {
  async create(req, res) {
    sendCreated(res, await challanService.create(ac(req), req.user, req.body));
  },
  async dispatch(req, res) {
    sendSuccess(res, await challanService.dispatch(ac(req), req.user, req.params.id));
  },
  async receive(req, res) {
    sendSuccess(res, await challanService.receive(ac(req), req.user, req.params.id));
  },
  async settle(req, res) {
    sendSuccess(res, await challanService.settle(ac(req), req.user, req.params.id));
  },
  async list(req, res) {
    const { rows, total, page, pageSize } = await challanService.list(req.user, req.validatedQuery);
    sendSuccess(res, rows, { meta: paginationMeta({ total, page, pageSize }) });
  },
  async outstandingRgp(req, res) {
    sendSuccess(res, { challans: await challanService.outstandingRgp(req.user) });
  },
  async get(req, res) {
    sendSuccess(res, await challanService.get(req.user, req.params.id));
  },
};

export default challanController;
