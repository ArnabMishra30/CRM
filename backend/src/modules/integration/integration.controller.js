import { integrationService } from './integration.service.js';
import { sendSuccess } from '../../lib/apiResponse.js';
import { auditContextFromRequest } from '../../lib/audit.js';

export const integrationController = {
  async status(req, res) {
    sendSuccess(res, await integrationService.status());
  },
  async retryOutbox(req, res) {
    sendSuccess(res, await integrationService.retryOutboxEvent(auditContextFromRequest(req), req.params.id));
  },
};

export default integrationController;
