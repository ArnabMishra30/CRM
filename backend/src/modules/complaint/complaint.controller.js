import { complaintService } from './complaint.service.js';
import { assignmentService } from './assignment.service.js';
import { visitService } from './visit.service.js';
import { jobReportService } from './jobReport.service.js';
import { partRequestService } from './partRequest.service.js';
import { escalationService } from './escalation.service.js';
import { sendSuccess, sendCreated, paginationMeta } from '../../lib/apiResponse.js';
import { auditContextFromRequest } from '../../lib/audit.js';

const ac = (req) => auditContextFromRequest(req);

export const complaintController = {
  // --- Complaint core --------------------------------------------------------
  async create(req, res) {
    const complaint = await complaintService.create(ac(req), req.user, req.body);
    sendCreated(res, complaint);
  },
  async list(req, res) {
    const { rows, total, page, pageSize } = await complaintService.list(req.user, req.validatedQuery);
    sendSuccess(res, rows, { meta: paginationMeta({ total, page, pageSize }) });
  },
  async get(req, res) {
    sendSuccess(res, await complaintService.getById(req.user, req.params.id));
  },
  async history(req, res) {
    sendSuccess(res, { history: await complaintService.history(req.user, req.params.id) });
  },
  async validate(req, res) {
    sendSuccess(res, await complaintService.validate(ac(req), req.user, req.params.id, req.body));
  },
  async cancel(req, res) {
    sendSuccess(res, await complaintService.cancel(ac(req), req.user, req.params.id, req.body));
  },
  async reopen(req, res) {
    sendSuccess(res, await complaintService.reopen(ac(req), req.user, req.params.id, req.body));
  },
  async close(req, res) {
    sendSuccess(res, await complaintService.close(ac(req), req.user, req.params.id, req.body));
  },

  // --- Assignment ------------------------------------------------------------
  async assign(req, res) {
    sendCreated(res, await assignmentService.assign(ac(req), req.user, req.params.id, req.body));
  },
  async reassign(req, res) {
    sendCreated(res, await assignmentService.reassign(ac(req), req.user, req.params.id, req.body));
  },
  async respond(req, res) {
    const { decision, rejectReasonId, rejectNote } = req.body;
    sendSuccess(res, await assignmentService.respond(ac(req), req.user, req.params.id, decision, { rejectReasonId, rejectNote }));
  },
  async assignments(req, res) {
    sendSuccess(res, { assignments: await assignmentService.listForComplaint(req.user, req.params.id) });
  },

  // --- Visits & OTP ----------------------------------------------------------
  async listVisits(req, res) {
    sendSuccess(res, { visits: await visitService.listForComplaint(req.user, req.params.id) });
  },
  async listReports(req, res) {
    sendSuccess(res, { reports: await jobReportService.listForComplaint(req.user, req.params.id) });
  },
  async scheduleVisit(req, res) {
    sendCreated(res, await visitService.schedule(ac(req), req.user, req.params.id, req.body));
  },
  async checkIn(req, res) {
    sendSuccess(res, await visitService.checkIn(ac(req), req.user, req.params.visitId, req.body));
  },
  async checkOut(req, res) {
    sendSuccess(res, await visitService.checkOut(ac(req), req.user, req.params.visitId, req.body));
  },
  async markReached(req, res) {
    sendSuccess(res, await visitService.markReached(ac(req), req.user, req.params.visitId, req.body));
  },
  async startWork(req, res) {
    sendSuccess(res, await visitService.startWork(ac(req), req.user, req.params.visitId, req.body));
  },
  async completeWork(req, res) {
    sendSuccess(res, await visitService.completeWork(ac(req), req.user, req.params.visitId, req.body));
  },
  async abortVisit(req, res) {
    sendSuccess(res, await visitService.abort(ac(req), req.user, req.params.visitId, req.body));
  },
  async addProof(req, res) {
    sendCreated(res, await visitService.addProof(ac(req), req.user, req.params.visitId, req.body));
  },
  async otpGenerate(req, res) {
    sendCreated(res, await visitService.generateOtp(ac(req), req.user, req.params.visitId, req.body));
  },
  async otpResend(req, res) {
    sendSuccess(res, await visitService.resendOtp(ac(req), req.user, req.params.visitId, req.body));
  },
  async otpVerify(req, res) {
    sendSuccess(res, await visitService.verifyOtp(ac(req), req.user, req.params.visitId, req.body));
  },

  // --- Job reports -----------------------------------------------------------
  async draftReport(req, res) {
    sendCreated(res, await jobReportService.draft(ac(req), req.user, req.params.id, req.body));
  },
  async submitReport(req, res) {
    sendSuccess(res, await jobReportService.submit(ac(req), req.user, req.params.reportId));
  },
  async verifyReport(req, res) {
    sendSuccess(res, await jobReportService.verify(ac(req), req.user, req.params.reportId, req.body));
  },
  async rejectReport(req, res) {
    sendSuccess(res, await jobReportService.reject(ac(req), req.user, req.params.reportId, req.body));
  },

  // --- Part requests ---------------------------------------------------------
  async requestPart(req, res) {
    sendCreated(res, await partRequestService.request(ac(req), req.user, req.params.id, req.body));
  },
  async listParts(req, res) {
    sendSuccess(res, { partRequests: await partRequestService.list(req.user, req.params.id) });
  },
  async approvePart(req, res) {
    sendSuccess(res, await partRequestService.approve(ac(req), req.user, req.params.partRequestId));
  },
  async rejectPart(req, res) {
    sendSuccess(res, await partRequestService.reject(ac(req), req.user, req.params.partRequestId, req.body));
  },

  // --- Escalations -----------------------------------------------------------
  async raiseEscalation(req, res) {
    sendCreated(res, await escalationService.raise(ac(req), req.user, req.params.id, req.body));
  },
  async transitionEscalation(req, res) {
    sendSuccess(res, await escalationService.transition(ac(req), req.user, req.params.escalationId, req.body.toStatus, { note: req.body.note }));
  },
};

export default complaintController;
