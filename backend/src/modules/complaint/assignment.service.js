/**
 * Assignment service. Enforces the SINGLE authoritative current assignment:
 * Complaint.currentAssignmentId is the only source of truth (the old
 * Assignment.isCurrent flag was removed in Prompt 3.1). On reassignment, in one
 * transaction, the superseded row is marked REASSIGNED with supersededById set,
 * the new row is created, and currentAssignmentId is repointed — so there is
 * never more than one "current" assignment, and the chain is auditable.
 */
import { prisma } from '../../database/prismaClient.js';
import { complaintRepository } from './complaint.repository.js';
import { complaintService } from './complaint.service.js';
import { assertComplaintTransition, assertAssignmentTransition } from './complaint.lifecycle.js';
import { writeAudit } from '../../lib/audit.js';
import { enqueue } from '../../events/outbox.js';
import { NotFoundError, RuleViolationError, ForbiddenError, ErrorCodes } from '../../lib/errors.js';

async function loadActiveTechnician(technicianId, tx) {
  const tech = await complaintRepository.findTechnicianById(technicianId, tx);
  if (!tech) throw new NotFoundError('Technician');
  if (tech.status !== 'ACTIVE') throw new RuleViolationError('Technician is not active');
  return tech;
}

export const assignmentService = {
  async assign(actor, user, complaintId, { technicianId, slaDueAt, serviceCharge, serviceChargeGstPct, serviceChargeGstInclusive }) {
    const complaint = await complaintService.getById(user, complaintId);
    assertComplaintTransition(complaint.status, 'ASSIGNED');

    return prisma.$transaction(async (tx) => {
      const tech = await loadActiveTechnician(technicianId, tx);
      const assignment = await complaintRepository.createAssignment(
        {
          complaintId,
          technicianId,
          status: 'ASSIGNED',
          assignedByUserId: user.id,
          slaDueAt: slaDueAt ?? complaint.slaResponseDueAt ?? null,
        },
        tx,
      );
      // Persist the service/labour charge onto the complaint when the admin set
      // one during assignment (only the provided fields are touched).
      const chargePatch = {};
      if (serviceCharge !== undefined) chargePatch.serviceCharge = serviceCharge;
      if (serviceChargeGstPct !== undefined) chargePatch.serviceChargeGstPct = serviceChargeGstPct;
      if (serviceChargeGstInclusive !== undefined) chargePatch.serviceChargeGstInclusive = serviceChargeGstInclusive;
      await complaintRepository.update(complaintId, { currentAssignmentId: assignment.id, status: 'ASSIGNED', ...chargePatch }, tx);
      await complaintRepository.addStatusHistory(
        { complaintId, fromStatus: complaint.status, toStatus: 'ASSIGNED', changedByUserId: user.id },
        tx,
      );
      await writeAudit(tx, {
        ...actor,
        action: 'complaint.assign',
        module: 'complaint',
        entityType: 'Complaint',
        entityId: complaintId,
        afterData: { assignmentId: assignment.id, technicianId },
      });
      await enqueue(tx, {
        eventType: 'notification.inapp',
        aggregateType: 'Assignment',
        aggregateId: assignment.id,
        payload: { userId: tech.userId, title: `New assignment for complaint ${complaint.complaintNo}`, category: 'ASSIGNMENT', entityType: 'Complaint', entityId: complaintId },
      });
      return assignment;
    });
  },

  async reassign(actor, user, complaintId, { technicianId, reasonCodeId, note }) {
    const complaint = await complaintService.getById(user, complaintId);
    if (!complaint.currentAssignmentId) throw new RuleViolationError('Complaint has no current assignment to reassign');
    if (!['ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'PARTS_PENDING', 'ON_HOLD_REPLACEMENT'].includes(complaint.status)) {
      throw new RuleViolationError(`Cannot reassign a complaint in status ${complaint.status}`);
    }

    return prisma.$transaction(async (tx) => {
      const current = await complaintRepository.findAssignmentById(complaint.currentAssignmentId, tx);
      if (current.technicianId === technicianId) throw new RuleViolationError('Already assigned to this technician');
      const tech = await loadActiveTechnician(technicianId, tx);

      const next = await complaintRepository.createAssignment(
        { complaintId, technicianId, status: 'ASSIGNED', assignedByUserId: user.id, slaDueAt: complaint.slaResponseDueAt ?? null },
        tx,
      );
      // Supersede the old row and repoint the single current pointer.
      await complaintRepository.updateAssignment(
        current.id,
        { status: 'REASSIGNED', supersededById: next.id, respondedAt: new Date() },
        tx,
      );
      await complaintRepository.update(complaintId, { currentAssignmentId: next.id, status: 'ASSIGNED' }, tx);
      await complaintRepository.addStatusHistory(
        { complaintId, fromStatus: complaint.status, toStatus: 'ASSIGNED', reasonCodeId: reasonCodeId ?? null, note: note ?? null, changedByUserId: user.id },
        tx,
      );
      await writeAudit(tx, {
        ...actor,
        action: 'complaint.reassign',
        module: 'complaint',
        entityType: 'Complaint',
        entityId: complaintId,
        beforeData: { assignmentId: current.id, technicianId: current.technicianId },
        afterData: { assignmentId: next.id, technicianId },
      });
      await enqueue(tx, {
        eventType: 'notification.inapp',
        aggregateType: 'Assignment',
        aggregateId: next.id,
        payload: { userId: tech.userId, title: `Reassigned complaint ${complaint.complaintNo}`, category: 'ASSIGNMENT', entityType: 'Complaint', entityId: complaintId },
      });
      return next;
    });
  },

  async respond(actor, user, complaintId, decision, { rejectReasonId, rejectNote } = {}) {
    const complaint = await complaintService.getById(user, complaintId);
    if (!complaint.currentAssignmentId) throw new RuleViolationError('No current assignment to respond to');

    return prisma.$transaction(async (tx) => {
      const current = await complaintRepository.findAssignmentById(complaint.currentAssignmentId, tx);
      const tech = await complaintRepository.findTechnicianById(current.technicianId, tx);
      // Only the assigned technician may accept/reject their own assignment.
      if (tech.userId !== user.id) {
        throw new ForbiddenError('Only the assigned technician can respond to this assignment', ErrorCodes.OUT_OF_SCOPE);
      }

      if (decision === 'ACCEPT') {
        assertAssignmentTransition(current.status, 'ACCEPTED');
        assertComplaintTransition(complaint.status, 'ACCEPTED');
        await complaintRepository.updateAssignment(current.id, { status: 'ACCEPTED', acceptedAt: new Date(), respondedAt: new Date() }, tx);
        await complaintRepository.update(complaintId, { status: 'ACCEPTED' }, tx);
        await complaintRepository.addStatusHistory({ complaintId, fromStatus: complaint.status, toStatus: 'ACCEPTED', changedByUserId: user.id }, tx);
        await writeAudit(tx, { ...actor, action: 'complaint.assignment.accept', module: 'complaint', entityType: 'Assignment', entityId: current.id });
        return { status: 'ACCEPTED' };
      }

      // REJECT: free the complaint back to the pool (no current assignment).
      assertAssignmentTransition(current.status, 'REJECTED');
      await complaintRepository.updateAssignment(current.id, { status: 'REJECTED', respondedAt: new Date(), rejectReasonId: rejectReasonId ?? null, rejectNote: rejectNote ?? null }, tx);
      await complaintRepository.update(complaintId, { currentAssignmentId: null, status: 'VALIDATED' }, tx);
      await complaintRepository.addStatusHistory({ complaintId, fromStatus: complaint.status, toStatus: 'VALIDATED', reasonCodeId: rejectReasonId ?? null, note: rejectNote ?? null, changedByUserId: user.id }, tx);
      await writeAudit(tx, { ...actor, action: 'complaint.assignment.reject', module: 'complaint', entityType: 'Assignment', entityId: current.id, afterData: { rejectReasonId: rejectReasonId ?? null } });
      return { status: 'REJECTED' };
    });
  },

  listForComplaint(user, complaintId) {
    return complaintService.getById(user, complaintId).then(() => complaintRepository.listAssignments(complaintId));
  },
};

export default assignmentService;
