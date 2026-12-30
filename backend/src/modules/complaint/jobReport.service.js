/**
 * Job report service — owns the Completed and Verified gates.
 *
 *   submit()  : DRAFT -> SUBMITTED, and moves the complaint IN_PROGRESS ->
 *               COMPLETED. REQUIRES at least one PRIMARY visit proof
 *               (OTP/PHOTO/SIGNATURE) on the complaint; GPS alone is never
 *               enough. This is the "technician done + report submitted" gate.
 *   verify()  : manager verifies a SUBMITTED report and moves the complaint
 *               COMPLETED -> VERIFIED (the claim gate). Only from COMPLETED.
 *   reject()  : SUBMITTED -> REJECTED and sends the complaint back to
 *               IN_PROGRESS for rework.
 *
 * Together these enforce the Completed -> Verified -> Closed invariant (Close
 * itself lives in complaintService and only runs from VERIFIED).
 */
import { prisma } from '../../database/prismaClient.js';
import { complaintRepository } from './complaint.repository.js';
import { complaintService } from './complaint.service.js';
import { commissionService } from '../commission/commission.service.js';
import { saleService } from '../sales/sale.service.js';
import { publicAttachment } from '../attachment/attachment.service.js';
import { assertComplaintTransition } from './complaint.lifecycle.js';
import { writeAudit } from '../../lib/audit.js';
import { enqueue } from '../../events/outbox.js';
import { NotFoundError, RuleViolationError, ForbiddenError, ErrorCodes } from '../../lib/errors.js';

async function resolveTechnician(user, complaint, technicianId) {
  // A technician authors their own report; a manager may author on behalf by
  // naming the technician, which must be the complaint's current technician.
  const own = await complaintRepository.findTechnicianByUserId(user.id);
  if (own) return own.id;
  if (!technicianId) throw new RuleViolationError('technicianId is required when the author is not a technician');
  if (complaint.currentAssignment && complaint.currentAssignment.technicianId !== technicianId) {
    throw new RuleViolationError('technicianId does not match the complaint current assignment');
  }
  return technicianId;
}

export const jobReportService = {
  /** List job reports for a complaint (scope-checked), with uploaded evidence. */
  async listForComplaint(user, complaintId) {
    await complaintService.getById(user, complaintId); // scope check
    const reports = await prisma.jobReport.findMany({
      where: { complaintId },
      orderBy: { createdAt: 'desc' },
      include: { technician: { select: { id: true, code: true } } },
    });
    const ids = reports.map((r) => r.id);
    const atts = ids.length
      ? await prisma.attachment.findMany({ where: { entityType: 'JOB_REPORT', entityId: { in: ids } }, orderBy: { createdAt: 'desc' } })
      : [];
    const byReport = new Map();
    for (const a of atts) {
      if (!byReport.has(a.entityId)) byReport.set(a.entityId, []);
      byReport.get(a.entityId).push(publicAttachment(a));
    }
    return reports.map((r) => ({ ...r, attachments: byReport.get(r.id) ?? [] }));
  },

  async draft(actor, user, complaintId, input) {
    const complaint = await complaintService.getById(user, complaintId);
    if (!['ACCEPTED', 'IN_PROGRESS', 'PARTS_PENDING', 'ON_HOLD_REPLACEMENT'].includes(complaint.status)) {
      throw new RuleViolationError(`Cannot author a job report while complaint is ${complaint.status}`);
    }
    const technicianId = await resolveTechnician(user, complaint, input.technicianId);

    return prisma.$transaction(async (tx) => {
      const report = await complaintRepository.createJobReport(
        {
          complaintId,
          visitId: input.visitId ?? null,
          technicianId,
          findings: input.findings ?? null,
          solution: input.solution ?? null,
          workDone: input.workDone ?? null,
          status: 'DRAFT',
        },
        tx,
      );
      await writeAudit(tx, { ...actor, action: 'jobreport.draft', module: 'complaint', entityType: 'JobReport', entityId: report.id, afterData: { complaintId } });
      return report;
    });
  },

  async submit(actor, user, jobReportId) {
    const report = await complaintRepository.findJobReportById(jobReportId);
    if (!report) throw new NotFoundError('Job report');
    if (report.status !== 'DRAFT') throw new RuleViolationError(`Only a DRAFT report can be submitted (is ${report.status})`);

    const complaint = await complaintService.getById(user, report.complaintId); // scope
    // Author check: only the report's technician (or a manager on behalf) submits.
    const own = await complaintRepository.findTechnicianByUserId(user.id);
    if (own && own.id !== report.technicianId) {
      throw new ForbiddenError('Only the report technician can submit it', ErrorCodes.OUT_OF_SCOPE);
    }

    if (complaint.status !== 'IN_PROGRESS') {
      throw new RuleViolationError(`Complaint must be IN_PROGRESS to complete (is ${complaint.status}); resolve parts/holds first`);
    }
    assertComplaintTransition(complaint.status, 'COMPLETED');

    const primaryProofs = await complaintRepository.countComplaintPrimaryProofs(report.complaintId);
    if (primaryProofs < 1) {
      throw new RuleViolationError('A primary visit proof (OTP, photo or signature) is required before completion; GPS alone is not sufficient');
    }

    return prisma.$transaction(async (tx) => {
      const updated = await complaintRepository.updateJobReport(jobReportId, { status: 'SUBMITTED', submittedAt: new Date() }, tx);
      await complaintRepository.update(report.complaintId, { status: 'COMPLETED' }, tx);
      await complaintRepository.addStatusHistory({ complaintId: report.complaintId, fromStatus: 'IN_PROGRESS', toStatus: 'COMPLETED', changedByUserId: user.id }, tx);
      await writeAudit(tx, { ...actor, action: 'complaint.complete', module: 'complaint', entityType: 'Complaint', entityId: report.complaintId, afterData: { jobReportId } });
      return updated;
    });
  },

  async verify(actor, user, jobReportId, { note } = {}) {
    const report = await complaintRepository.findJobReportById(jobReportId);
    if (!report) throw new NotFoundError('Job report');
    if (report.status !== 'SUBMITTED') throw new RuleViolationError(`Only a SUBMITTED report can be verified (is ${report.status})`);

    const complaint = await complaintService.getById(user, report.complaintId);
    if (complaint.status !== 'COMPLETED') throw new RuleViolationError(`Complaint must be COMPLETED to verify (is ${complaint.status})`);
    assertComplaintTransition(complaint.status, 'VERIFIED');

    return prisma.$transaction(async (tx) => {
      const updated = await complaintRepository.updateJobReport(jobReportId, { status: 'VERIFIED', verifiedByUserId: user.id, verifiedAt: new Date() }, tx);
      await complaintRepository.update(report.complaintId, { status: 'VERIFIED' }, tx);
      await complaintRepository.addStatusHistory({ complaintId: report.complaintId, fromStatus: 'COMPLETED', toStatus: 'VERIFIED', note: note ?? null, changedByUserId: user.id }, tx);
      await writeAudit(tx, { ...actor, action: 'complaint.verify', module: 'complaint', entityType: 'Complaint', entityId: report.complaintId, afterData: { jobReportId } });
      // Generate SERVICE commission for the verifying technician's job. This is
      // the configured "eligible completed job" trigger. Idempotent + safe: an
      // unconfigured/ambiguous rule or no service charge simply earns nothing.
      const chargeInfo = await tx.complaint.findUnique({
        where: { id: report.complaintId },
        select: { id: true, serviceCharge: true, serviceChargeGstPct: true, serviceChargeGstInclusive: true, serviceCategoryId: true },
      });
      if (chargeInfo) {
        await commissionService.computeForServiceJob(tx, actor, { complaint: chargeInfo, technicianId: report.technicianId });
      }
      // Finalize any bill the technician raised on this job. The manager's
      // approval authorizes it, so the DRAFT sale is confirmed now: spare-part
      // van stock is deducted and sale commission recorded, atomically with the
      // approval. Fails loudly (rolls back the approval) if stock is short, so a
      // bill is never approved without the parts to back it.
      await saleService.confirmDraftSalesForComplaint(tx, actor, report.complaintId);
      // Verified complaint is the claim gate; notify (in-app) the logger.
      if (complaint.loggedByUserId) {
        await enqueue(tx, { eventType: 'notification.inapp', aggregateType: 'Complaint', aggregateId: report.complaintId, payload: { userId: complaint.loggedByUserId, title: `Complaint ${complaint.complaintNo} verified`, category: 'COMPLAINT', entityType: 'Complaint', entityId: report.complaintId } });
      }
      return updated;
    });
  },

  async reject(actor, user, jobReportId, { rejectionReasonId, rejectionNote }) {
    const report = await complaintRepository.findJobReportById(jobReportId);
    if (!report) throw new NotFoundError('Job report');
    if (report.status !== 'SUBMITTED') throw new RuleViolationError(`Only a SUBMITTED report can be rejected (is ${report.status})`);

    const complaint = await complaintService.getById(user, report.complaintId);
    assertComplaintTransition(complaint.status, 'IN_PROGRESS'); // COMPLETED -> IN_PROGRESS (rework)

    return prisma.$transaction(async (tx) => {
      const updated = await complaintRepository.updateJobReport(jobReportId, { status: 'REJECTED', rejectionReasonId: rejectionReasonId ?? null, rejectionNote: rejectionNote ?? null }, tx);
      await complaintRepository.update(report.complaintId, { status: 'IN_PROGRESS' }, tx);
      await complaintRepository.addStatusHistory({ complaintId: report.complaintId, fromStatus: 'COMPLETED', toStatus: 'IN_PROGRESS', reasonCodeId: rejectionReasonId ?? null, note: rejectionNote ?? null, changedByUserId: user.id }, tx);
      await writeAudit(tx, { ...actor, action: 'jobreport.reject', module: 'complaint', entityType: 'JobReport', entityId: jobReportId, afterData: { rejectionReasonId: rejectionReasonId ?? null } });
      return updated;
    });
  },
};

export default jobReportService;
