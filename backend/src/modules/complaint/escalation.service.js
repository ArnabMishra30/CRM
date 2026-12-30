/**
 * Escalation service: raise and progress escalations against a complaint, with
 * full status history. Also used by the SLA sweep to auto-raise an escalation
 * when a complaint breaches its snapshotted SLA.
 */
import { prisma } from '../../database/prismaClient.js';
import { complaintRepository } from './complaint.repository.js';
import { complaintService } from './complaint.service.js';
import { nextCode } from '../../lib/numbering.js';
import { writeAudit } from '../../lib/audit.js';
import { NotFoundError, InvalidStateTransitionError } from '../../lib/errors.js';

const ESC_TRANSITIONS = { OPEN: ['IN_PROGRESS', 'RESOLVED', 'CLOSED'], IN_PROGRESS: ['RESOLVED', 'CLOSED'], RESOLVED: ['CLOSED'], CLOSED: [] };

export const escalationService = {
  async raise(actor, user, complaintId, { escalationReasonId, type = 'NORMAL', remark, expectedClosureAt, source }) {
    await complaintService.getById(user, complaintId); // scope
    return prisma.$transaction(async (tx) => {
      const escalationNo = await nextCode(tx, 'ESCALATION', { defaultPrefix: 'ESC', defaultPattern: '{prefix}{yy}{mm}{seq:5}' });
      const escalation = await complaintRepository.createEscalation(
        { escalationNo, complaintId, status: 'OPEN', type, escalationReasonId: escalationReasonId ?? null, raisedByUserId: user.id, remark: remark ?? null, expectedClosureAt: expectedClosureAt ?? null, source: source ?? null },
        tx,
      );
      await complaintRepository.addEscalationHistory({ escalationId: escalation.id, fromStatus: null, toStatus: 'OPEN', changedByUserId: user.id }, tx);
      await writeAudit(tx, { ...actor, action: 'escalation.raise', module: 'complaint', entityType: 'Escalation', entityId: escalation.id, afterData: { complaintId, type } });
      return escalation;
    });
  },

  async transition(actor, user, escalationId, toStatus, { note } = {}) {
    const escalation = await complaintRepository.findEscalationById(escalationId);
    if (!escalation) throw new NotFoundError('Escalation');
    await complaintService.getById(user, escalation.complaintId); // scope
    if (!(ESC_TRANSITIONS[escalation.status] ?? []).includes(toStatus)) {
      throw new InvalidStateTransitionError(`Escalation cannot move from ${escalation.status} to ${toStatus}`);
    }
    return prisma.$transaction(async (tx) => {
      const extra = toStatus === 'RESOLVED' ? { resolvedByUserId: user.id, resolvedAt: new Date() } : {};
      const updated = await complaintRepository.updateEscalation(escalationId, { status: toStatus, ...extra }, tx);
      await complaintRepository.addEscalationHistory({ escalationId, fromStatus: escalation.status, toStatus, note: note ?? null, changedByUserId: user.id }, tx);
      await writeAudit(tx, { ...actor, action: `escalation.${toStatus.toLowerCase()}`, module: 'complaint', entityType: 'Escalation', entityId: escalationId });
      return updated;
    });
  },
};

export default escalationService;
