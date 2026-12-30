/**
 * Complaint-domain routes. Permission keys:
 *   complaint:read    read complaints / history / assignments / parts
 *   complaint:write   create complaints
 *   complaint:validate triage
 *   complaint:assign  assign / reassign
 *   complaint:work    technician actions (respond, visits, OTP, draft/submit report, request parts)
 *   complaint:verify  manager verify / reject job report
 *   complaint:parts   approve / reject part requests
 *   complaint:close   close
 *   complaint:cancel  cancel
 *   complaint:reopen  reopen
 *   complaint:escalate raise / progress escalations
 * Record-level scope (branch/dealer/self) is enforced inside every service call.
 */
import { Router } from 'express';
import { complaintController as c } from './complaint.controller.js';
import * as v from './complaint.validators.js';
import { validate } from '../../middlewares/validate.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { requirePermission } from '../../middlewares/authorize.js';
import { asyncHandler } from '../../lib/asyncHandler.js';

export const complaintRouter = Router();
complaintRouter.use(authenticate);

const P = requirePermission;

// Core
complaintRouter.get('/', P('complaint:read'), validate(v.listComplaintSchema), asyncHandler(c.list));
complaintRouter.post('/', P('complaint:write'), validate(v.createComplaintSchema), asyncHandler(c.create));
complaintRouter.get('/:id', P('complaint:read'), validate(v.idParam), asyncHandler(c.get));
complaintRouter.get('/:id/history', P('complaint:read'), validate(v.idParam), asyncHandler(c.history));
complaintRouter.post('/:id/validate', P('complaint:validate'), validate(v.validateComplaintSchema), asyncHandler(c.validate));
complaintRouter.post('/:id/cancel', P('complaint:cancel'), validate(v.reasonNoteSchema), asyncHandler(c.cancel));
complaintRouter.post('/:id/reopen', P('complaint:reopen'), validate(v.reasonNoteSchema), asyncHandler(c.reopen));
complaintRouter.post('/:id/close', P('complaint:close'), validate(v.closeSchema), asyncHandler(c.close));

// Assignment
complaintRouter.get('/:id/assignments', P('complaint:read'), validate(v.idParam), asyncHandler(c.assignments));
complaintRouter.post('/:id/assign', P('complaint:assign'), validate(v.assignSchema), asyncHandler(c.assign));
complaintRouter.post('/:id/reassign', P('complaint:assign'), validate(v.reassignSchema), asyncHandler(c.reassign));
complaintRouter.post('/:id/respond', P('complaint:work'), validate(v.respondSchema), asyncHandler(c.respond));

// Visits & OTP
complaintRouter.get('/:id/visits', P('complaint:read'), validate(v.idParam), asyncHandler(c.listVisits));
complaintRouter.get('/:id/reports', P('complaint:read'), validate(v.idParam), asyncHandler(c.listReports));
complaintRouter.post('/:id/visits', P('complaint:work'), validate(v.scheduleVisitSchema), asyncHandler(c.scheduleVisit));
complaintRouter.post('/visits/:visitId/check-in', P('complaint:work'), validate(v.checkInSchema), asyncHandler(c.checkIn));
complaintRouter.post('/visits/:visitId/check-out', P('complaint:work'), validate(v.checkOutSchema), asyncHandler(c.checkOut));
complaintRouter.post('/visits/:visitId/reached', P('complaint:work'), validate(v.reachedSchema), asyncHandler(c.markReached));
complaintRouter.post('/visits/:visitId/start-work', P('complaint:work'), validate(v.startWorkSchema), asyncHandler(c.startWork));
complaintRouter.post('/visits/:visitId/complete-work', P('complaint:work'), validate(v.completeWorkSchema), asyncHandler(c.completeWork));
complaintRouter.post('/visits/:visitId/abort', P('complaint:work'), validate(v.abortVisitSchema), asyncHandler(c.abortVisit));
complaintRouter.post('/visits/:visitId/proofs', P('complaint:work'), validate(v.addProofSchema), asyncHandler(c.addProof));
complaintRouter.post('/visits/:visitId/otp', P('complaint:work'), validate(v.otpGenerateSchema), asyncHandler(c.otpGenerate));
complaintRouter.post('/visits/:visitId/otp/resend', P('complaint:work'), validate(v.otpResendSchema), asyncHandler(c.otpResend));
complaintRouter.post('/visits/:visitId/otp/verify', P('complaint:work'), validate(v.otpVerifySchema), asyncHandler(c.otpVerify));

// Job reports
complaintRouter.post('/:id/reports', P('complaint:work'), validate(v.draftReportSchema), asyncHandler(c.draftReport));
complaintRouter.post('/reports/:reportId/submit', P('complaint:work'), validate(v.reportIdParam), asyncHandler(c.submitReport));
complaintRouter.post('/reports/:reportId/verify', P('complaint:verify'), validate(v.verifyReportSchema), asyncHandler(c.verifyReport));
complaintRouter.post('/reports/:reportId/reject', P('complaint:verify'), validate(v.rejectReportSchema), asyncHandler(c.rejectReport));

// Part requests
complaintRouter.get('/:id/parts', P('complaint:read'), validate(v.idParam), asyncHandler(c.listParts));
complaintRouter.post('/:id/parts', P('complaint:work'), validate(v.partRequestSchema), asyncHandler(c.requestPart));
complaintRouter.post('/parts/:partRequestId/approve', P('complaint:parts'), validate(v.partIdParam), asyncHandler(c.approvePart));
complaintRouter.post('/parts/:partRequestId/reject', P('complaint:parts'), validate(v.rejectPartSchema), asyncHandler(c.rejectPart));

// Escalations
complaintRouter.post('/:id/escalations', P('complaint:escalate'), validate(v.raiseEscalationSchema), asyncHandler(c.raiseEscalation));
complaintRouter.post('/escalations/:escalationId/transition', P('complaint:escalate'), validate(v.escalationTransitionSchema), asyncHandler(c.transitionEscalation));

export default complaintRouter;
