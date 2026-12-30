/**
 * Part-request service: a technician requests spare parts for a complaint; a
 * manager approves or rejects. The physical ISSUE of stock (immutable movement
 * + transactional balance deduction) is performed by the inventory module
 * (inventoryService.issuePartRequest) so stock rules live in one place.
 *
 * Approving a part request moves the complaint to PARTS_PENDING; issuing the
 * parts (inventory module) returns it to IN_PROGRESS.
 */
import { prisma } from '../../database/prismaClient.js';
import { complaintRepository } from './complaint.repository.js';
import { complaintService } from './complaint.service.js';
import { writeAudit } from '../../lib/audit.js';
import { NotFoundError, RuleViolationError } from '../../lib/errors.js';

export const partRequestService = {
  async request(actor, user, complaintId, input) {
    const complaint = await complaintService.getById(user, complaintId);
    if (!['ACCEPTED', 'IN_PROGRESS', 'PARTS_PENDING'].includes(complaint.status)) {
      throw new RuleViolationError(`Cannot request parts while complaint is ${complaint.status}`);
    }
    const own = await complaintRepository.findTechnicianByUserId(user.id);

    return prisma.$transaction(async (tx) => {
      const pr = await complaintRepository.createPartRequest(
        {
          complaintId,
          visitId: input.visitId ?? null,
          sparePartId: input.sparePartId,
          quantity: input.quantity ?? 1,
          status: 'REQUESTED',
          requestedByTechId: own?.id ?? null,
          isChargeable: input.isChargeable ?? complaint.isChargeable ?? false,
          alternateOfPartId: input.alternateOfPartId ?? null,
        },
        tx,
      );
      await writeAudit(tx, { ...actor, action: 'partrequest.create', module: 'complaint', entityType: 'PartRequest', entityId: pr.id, afterData: { complaintId, sparePartId: input.sparePartId, quantity: pr.quantity } });
      return pr;
    });
  },

  async approve(actor, user, partRequestId) {
    const pr = await complaintRepository.findPartRequestById(partRequestId);
    if (!pr) throw new NotFoundError('Part request');
    if (pr.status !== 'REQUESTED') throw new RuleViolationError(`Only a REQUESTED part can be approved (is ${pr.status})`);
    const complaint = await complaintService.getById(user, pr.complaintId);

    return prisma.$transaction(async (tx) => {
      const updated = await complaintRepository.updatePartRequest(partRequestId, { status: 'APPROVED', approvedByUserId: user.id, approvedAt: new Date() }, tx);
      if (complaint.status === 'IN_PROGRESS') {
        await complaintRepository.update(pr.complaintId, { status: 'PARTS_PENDING' }, tx);
        await complaintRepository.addStatusHistory({ complaintId: pr.complaintId, fromStatus: 'IN_PROGRESS', toStatus: 'PARTS_PENDING', changedByUserId: user.id }, tx);
      }
      await writeAudit(tx, { ...actor, action: 'partrequest.approve', module: 'complaint', entityType: 'PartRequest', entityId: partRequestId });
      return updated;
    });
  },

  async reject(actor, user, partRequestId, { rejectionReasonId }) {
    const pr = await complaintRepository.findPartRequestById(partRequestId);
    if (!pr) throw new NotFoundError('Part request');
    if (pr.status !== 'REQUESTED') throw new RuleViolationError(`Only a REQUESTED part can be rejected (is ${pr.status})`);
    await complaintService.getById(user, pr.complaintId);

    return prisma.$transaction(async (tx) => {
      const updated = await complaintRepository.updatePartRequest(partRequestId, { status: 'REJECTED', rejectionReasonId: rejectionReasonId ?? null }, tx);
      await writeAudit(tx, { ...actor, action: 'partrequest.reject', module: 'complaint', entityType: 'PartRequest', entityId: partRequestId });
      return updated;
    });
  },

  async list(user, complaintId) {
    await complaintService.getById(user, complaintId); // scope
    return prisma.partRequest.findMany({ where: { complaintId }, orderBy: { createdAt: 'asc' } });
  },
};

export default partRequestService;
