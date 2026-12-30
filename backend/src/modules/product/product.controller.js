import { productService } from './product.service.js';
import { sendSuccess, sendCreated, paginationMeta } from '../../lib/apiResponse.js';
import { auditContextFromRequest } from '../../lib/audit.js';

const ac = (req) => auditContextFromRequest(req);

export const productController = {
  async list(req, res) {
    const { rows, total, page, pageSize } = await productService.list(req.validatedQuery);
    sendSuccess(res, rows, { meta: paginationMeta({ total, page, pageSize }) });
  },
  async get(req, res) {
    sendSuccess(res, await productService.get(req.params.id));
  },
  async create(req, res) {
    sendCreated(res, await productService.create(ac(req), req.body));
  },
  async update(req, res) {
    sendSuccess(res, await productService.update(ac(req), req.params.id, req.body));
  },
  async discontinue(req, res) {
    sendSuccess(res, await productService.discontinue(ac(req), req.params.id));
  },
  async restore(req, res) {
    sendSuccess(res, await productService.restore(ac(req), req.params.id));
  },
  async addPart(req, res) {
    sendCreated(res, await productService.addCompatiblePart(ac(req), req.params.id, req.body));
  },
  async removePart(req, res) {
    sendSuccess(res, await productService.removeCompatiblePart(ac(req), req.params.id, req.params.bomId));
  },
};

export default productController;
