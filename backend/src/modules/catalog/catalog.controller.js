import { catalogService } from './catalog.service.js';
import { sendSuccess } from '../../lib/apiResponse.js';

export const catalogController = {
  async list(req, res) {
    const data = await catalogService.list(req.user, req.validatedQuery ?? {});
    sendSuccess(res, data);
  },
};

export default catalogController;
