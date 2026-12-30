/**
 * Field-service workflow routes. Reuses existing complaint permissions:
 *   complaint:read   workflow / tracking / payment read / feedback QR
 *   complaint:work   technician actions (location ping, final submit)
 *   complaint:verify manager actions (approve/reject work, reach override, payment)
 * Record-level scope (branch/dealer/self) is enforced inside every service call.
 *
 * Public (unauthenticated) customer feedback lives in publicRouter below.
 */
import { Router } from 'express';
import { fieldServiceController as c, publicFeedbackController as pub } from './fieldservice.controller.js';
import * as v from './fieldservice.validators.js';
import { validate } from '../../middlewares/validate.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { requirePermission } from '../../middlewares/authorize.js';
import { asyncHandler } from '../../lib/asyncHandler.js';

const P = requirePermission;

export const fieldServiceRouter = Router();
fieldServiceRouter.use(authenticate);

// Reads
fieldServiceRouter.get('/complaints/:id/workflow', P('complaint:read'), validate(v.complaintIdParam), asyncHandler(c.workflow));
fieldServiceRouter.get('/tracking', P('complaint:read'), validate(v.trackingSchema), asyncHandler(c.tracking));
fieldServiceRouter.get('/complaints/:id/payment', P('complaint:read'), validate(v.complaintIdParam), asyncHandler(c.getPayment));
fieldServiceRouter.get('/complaints/:id/feedback-qr', P('complaint:read'), validate(v.complaintIdParam), asyncHandler(c.feedbackQr));

// Technician
fieldServiceRouter.post('/visits/:visitId/location', P('complaint:work'), validate(v.locationSchema), asyncHandler(c.ingestLocation));
fieldServiceRouter.post('/complaints/:id/final-submit', P('complaint:work'), validate(v.complaintIdParam), asyncHandler(c.finalSubmit));

// Admin / manager
fieldServiceRouter.post('/visits/:visitId/reach-override', P('complaint:verify'), validate(v.reachOverrideSchema), asyncHandler(c.reachOverride));
fieldServiceRouter.post('/complaints/:id/approve-work', P('complaint:verify'), validate(v.approveWorkSchema), asyncHandler(c.approveWork));
fieldServiceRouter.post('/complaints/:id/reject-work', P('complaint:verify'), validate(v.rejectWorkSchema), asyncHandler(c.rejectWork));
fieldServiceRouter.post('/complaints/:id/payment', P('complaint:verify'), validate(v.setPaymentSchema), asyncHandler(c.setPayment));
fieldServiceRouter.post('/complaints/:id/payment/confirm', P('complaint:verify'), validate(v.confirmPaymentSchema), asyncHandler(c.confirmPayment));
fieldServiceRouter.post('/complaints/:id/payment/fail', P('complaint:verify'), validate(v.failPaymentSchema), asyncHandler(c.failPayment));

// Public, unauthenticated customer feedback (token is the authority).
export const publicRouter = Router();
publicRouter.get('/feedback/:token', validate(v.feedbackTokenParam), asyncHandler(pub.get));
publicRouter.post('/feedback/:token', validate(v.feedbackSubmitSchema), asyncHandler(pub.submit));

export default fieldServiceRouter;
