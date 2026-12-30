import { fieldServiceService as s } from './fieldservice.service.js';
import { sendSuccess, sendCreated } from '../../lib/apiResponse.js';
import { auditContextFromRequest } from '../../lib/audit.js';

const ac = (req) => auditContextFromRequest(req);

export const fieldServiceController = {
  // Reads
  async workflow(req, res) {
    sendSuccess(res, await s.workflow(req.user, req.params.id));
  },
  async tracking(req, res) {
    sendSuccess(res, await s.tracking(req.user, req.validatedQuery ?? {}));
  },
  async getPayment(req, res) {
    sendSuccess(res, await s.getPayment(req.user, req.params.id));
  },
  async feedbackQr(req, res) {
    sendSuccess(res, await s.feedbackQr(req.user, req.params.id));
  },

  // Technician
  async ingestLocation(req, res) {
    sendCreated(res, await s.ingestLocation(ac(req), req.user, req.params.visitId, req.body));
  },
  async finalSubmit(req, res) {
    sendSuccess(res, await s.finalSubmit(ac(req), req.user, req.params.id));
  },

  // Admin / manager
  async reachOverride(req, res) {
    sendSuccess(res, await s.reachOverride(ac(req), req.user, req.params.visitId, req.body));
  },
  async approveWork(req, res) {
    sendSuccess(res, await s.approveWork(ac(req), req.user, req.params.id, req.body));
  },
  async rejectWork(req, res) {
    sendSuccess(res, await s.rejectWork(ac(req), req.user, req.params.id, req.body));
  },
  async setPayment(req, res) {
    sendSuccess(res, await s.setPayment(ac(req), req.user, req.params.id, req.body));
  },
  async confirmPayment(req, res) {
    sendSuccess(res, await s.confirmPayment(ac(req), req.user, req.params.id, req.body));
  },
  async failPayment(req, res) {
    sendSuccess(res, await s.failPayment(ac(req), req.user, req.params.id, req.body));
  },
};

// Public, unauthenticated feedback (no actor; no scope — token is the authority).
export const publicFeedbackController = {
  async get(req, res) {
    sendSuccess(res, await s.publicGetFeedback(req.params.token));
  },
  async submit(req, res) {
    sendSuccess(res, await s.publicSubmitFeedback(req.params.token, req.body));
  },
};

export default fieldServiceController;
