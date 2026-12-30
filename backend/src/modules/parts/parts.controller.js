import { partsService } from './parts.service.js';
import { sendSuccess, sendCreated, paginationMeta } from '../../lib/apiResponse.js';
import { auditContextFromRequest } from '../../lib/audit.js';

const ac = (req) => auditContextFromRequest(req);

export const partsController = {
  // Part master
  async getPart(req, res) {
    sendSuccess(res, await partsService.getPart(req.params.id));
  },
  async updatePart(req, res) {
    sendSuccess(res, await partsService.updatePart(ac(req), req.params.id, req.body));
  },
  async discontinuePart(req, res) {
    sendSuccess(res, await partsService.discontinuePart(ac(req), req.params.id, req.body));
  },
  async restorePart(req, res) {
    sendSuccess(res, await partsService.restorePart(ac(req), req.params.id));
  },

  // Model master
  async createModel(req, res) {
    sendCreated(res, await partsService.createModel(ac(req), req.body));
  },
  async getModel(req, res) {
    sendSuccess(res, await partsService.getModel(req.params.id));
  },
  async updateModel(req, res) {
    sendSuccess(res, await partsService.updateModel(ac(req), req.params.id, req.body));
  },
  async listModels(req, res) {
    const { rows, total, page, pageSize } = await partsService.listModels(req.validatedQuery);
    sendSuccess(res, rows, { meta: paginationMeta({ total, page, pageSize }) });
  },

  // BOM
  async listBom(req, res) {
    sendSuccess(res, { bom: await partsService.listBom(req.params.id) });
  },
  async addBom(req, res) {
    sendCreated(res, await partsService.addBom(ac(req), req.params.id, req.body));
  },
  async removeBom(req, res) {
    sendSuccess(res, await partsService.removeBom(ac(req), req.params.bomId));
  },

  // Alternates
  async listAlternates(req, res) {
    sendSuccess(res, { alternates: await partsService.listAlternates(req.params.id) });
  },
  async addAlternate(req, res) {
    sendCreated(res, await partsService.addAlternate(ac(req), req.params.id, req.body));
  },
  async removeAlternate(req, res) {
    sendSuccess(res, await partsService.removeAlternate(ac(req), req.params.altId));
  },

  // E-catalogue
  async listEcatalogue(req, res) {
    sendSuccess(res, { documents: await partsService.listEcatalogue(req.params.id) });
  },
  async addEcatalogue(req, res) {
    sendCreated(res, await partsService.addEcatalogue(ac(req), req.params.id, req.body));
  },

  // Catalogue search
  async catalogue(req, res) {
    const { rows, total, page, pageSize } = await partsService.catalogue(req.validatedQuery);
    sendSuccess(res, rows, { meta: paginationMeta({ total, page, pageSize }) });
  },
};

export default partsController;
