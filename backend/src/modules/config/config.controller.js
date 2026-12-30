import { configService } from './config.service.js';
import { sendSuccess } from '../../lib/apiResponse.js';

export const configController = {
  async branches(req, res) {
    sendSuccess(res, { branches: await configService.listBranches(req.user) });
  },
  async serviceCategories(_req, res) {
    sendSuccess(res, { serviceCategories: await configService.listServiceCategories() });
  },
  async complaintTypes(_req, res) {
    sendSuccess(res, { complaintTypes: await configService.listComplaintTypes() });
  },
  async productModels(req, res) {
    sendSuccess(res, { productModels: await configService.listProductModels({ q: req.query.q }) });
  },
  async slaPolicies(_req, res) {
    sendSuccess(res, { slaPolicies: await configService.listSlaPolicies() });
  },
};

export default configController;
