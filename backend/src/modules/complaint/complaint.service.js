/**
 * Complaint service: creation (with warranty + SLA snapshot), scope-aware
 * reads, and the lifecycle transitions that are not owned by a more specific
 * service (validate, cancel, reopen, close). Verification lives with job reports
 * (jobReport.service.js) because it depends on report + proof state.
 *
 * SLA is SNAPSHOTTED onto the complaint at validation time: the policy id and
 * the computed response/resolution deadlines are stored, so a later change to
 * the SLA policy does not retroactively move this complaint's deadlines.
 *
 * Warranty is SNAPSHOTTED at creation (IN/OUT/UNKNOWN) from the customer product
 * if one is linked, so chargeability is judged against the state at logging time.
 */
import { prisma } from '../../database/prismaClient.js';
import { complaintRepository } from './complaint.repository.js';
import { assertComplaintTransition } from './complaint.lifecycle.js';
import { nextCode } from '../../lib/numbering.js';
import { writeAudit } from '../../lib/audit.js';
import { enqueue } from '../../events/outbox.js';
import { buildScopeWhere, assertInScope } from '../../lib/scope.js';
import { resolvePaging } from '../../lib/pagination.js';
import { NotFoundError, RuleViolationError } from '../../lib/errors.js';

const SORTABLE = ['createdAt', 'priority', 'status', 'slaResolutionDueAt', 'complaintNo'];

const SCOPE_MAPPING = {
  branchField: 'branchId',
  dealerField: 'dealerId',
  selfWhere: (user) => ({
    OR: [{ loggedByUserId: user.id }, { assignments: { some: { technician: { userId: user.id } } } }],
  }),
};

function isSelfComplaint(user, complaint) {
  return (
    complaint.loggedByUserId === user.id ||
    complaint.currentAssignment?.technician?.userId === user.id
  );
}

export const complaintService = {
  async create(actor, user, input) {
    // Warranty snapshot from the linked product (if any).
    let warrantyStatus = 'UNKNOWN';
    if (input.customerProductId) {
      const product = await prisma.customerProduct.findUnique({
        where: { id: input.customerProductId },
        select: { warrantyEnd: true, customerId: true },
      });
      if (!product) throw new NotFoundError('Customer product');
      if (product.customerId !== input.customerId) {
        throw new RuleViolationError('The product does not belong to this customer');
      }
      if (product.warrantyEnd) warrantyStatus = product.warrantyEnd > new Date() ? 'IN' : 'OUT';
    }

    const complaint = await prisma.$transaction(async (tx) => {
      const complaintNo = await nextCode(tx, 'COMPLAINT', { defaultPrefix: 'CMP', defaultPattern: '{prefix}{yy}{mm}{seq:6}' });
      const created = await complaintRepository.create(
        {
          complaintNo,
          customerId: input.customerId,
          customerProductId: input.customerProductId ?? null,
          serviceAddressId: input.serviceAddressId ?? null,
          branchId: input.branchId,
          dealerId: user.principalType === 'DEALER' ? user.dealerId : input.dealerId ?? null,
          serviceCategoryId: input.serviceCategoryId ?? null,
          complaintTypeId: input.complaintTypeId ?? null,
          priority: input.priority ?? 'MEDIUM',
          source: input.source ?? 'STAFF',
          channelReference: input.channelReference ?? null,
          defectReported: input.defectReported ?? null,
          warrantyStatus,
          amcContractId: input.amcContractId ?? null,
          isChargeable: input.isChargeable ?? false,
          status: 'PENDING',
          loggedByUserId: user.id,
        },
        tx,
      );
      await complaintRepository.addStatusHistory(
        { complaintId: created.id, fromStatus: null, toStatus: 'PENDING', changedByUserId: user.id },
        tx,
      );
      await writeAudit(tx, {
        ...actor,
        action: 'complaint.create',
        module: 'complaint',
        entityType: 'Complaint',
        entityId: created.id,
        afterData: { complaintNo, customerId: created.customerId, branchId: created.branchId, warrantyStatus },
      });
      return created;
    });

    return complaintRepository.findById(complaint.id);
  },

  async getById(user, id) {
    const complaint = await complaintRepository.findById(id);
    if (!complaint) throw new NotFoundError('Complaint');
    assertInScope(
      user,
      { branchId: complaint.branchId, dealerId: complaint.dealerId, isSelf: isSelfComplaint(user, complaint) },
      { resource: 'complaint' },
    );
    return complaint;
  },

  async list(user, query) {
    const paging = resolvePaging(query, SORTABLE, 'createdAt');
    const scopeWhere = buildScopeWhere(user, SCOPE_MAPPING);
    const where = { AND: [scopeWhere] };
    if (query.status) where.AND.push({ status: query.status });
    if (query.priority) where.AND.push({ priority: query.priority });
    if (query.branchId) where.AND.push({ branchId: query.branchId });
    if (query.customerId) where.AND.push({ customerId: query.customerId });
    if (query.breached) where.AND.push({ slaBreached: true });
    if (query.search) {
      where.AND.push({ complaintNo: { contains: query.search.trim(), mode: 'insensitive' } });
    }
    const { rows, total } = await complaintRepository.list({ where, ...paging });
    return { rows, total, page: paging.page, pageSize: paging.pageSize };
  },

  history(user, id) {
    return this.getById(user, id).then(() => complaintRepository.listStatusHistory(id));
  },

  /** Compute the SLA snapshot fields for a complaint (does not persist). */
  async computeSlaSnapshot(tx, { complaintTypeId, priority, baseTime }) {
    const policy = await complaintRepository.findApplicableSlaPolicy({ complaintTypeId, priority }, tx);
    if (!policy) return {};
    const base = baseTime ?? new Date();
    return {
      slaPolicyId: policy.id,
      slaResponseDueAt: policy.responseMinutes ? new Date(base.getTime() + policy.responseMinutes * 60_000) : null,
      slaResolutionDueAt: policy.resolutionHours ? new Date(base.getTime() + policy.resolutionHours * 3_600_000) : null,
    };
  },

  async validate(actor, user, id, patch) {
    const complaint = await this.getById(user, id);
    assertComplaintTransition(complaint.status, 'VALIDATED');

    return prisma.$transaction(async (tx) => {
      const fields = {
        status: 'VALIDATED',
        priority: patch.priority ?? complaint.priority,
        complaintTypeId: patch.complaintTypeId ?? complaint.complaintTypeId,
        serviceCategoryId: patch.serviceCategoryId ?? complaint.serviceCategoryId,
        isChargeable: patch.isChargeable ?? complaint.isChargeable,
      };
      const sla = await this.computeSlaSnapshot(tx, {
        complaintTypeId: fields.complaintTypeId,
        priority: fields.priority,
        baseTime: complaint.createdAt,
      });
      const updated = await complaintRepository.update(id, { ...fields, ...sla }, tx);
      await complaintRepository.addStatusHistory(
        { complaintId: id, fromStatus: complaint.status, toStatus: 'VALIDATED', changedByUserId: user.id, note: patch.note ?? null },
        tx,
      );
      await writeAudit(tx, {
        ...actor,
        action: 'complaint.validate',
        module: 'complaint',
        entityType: 'Complaint',
        entityId: id,
        beforeData: { status: complaint.status },
        afterData: { status: 'VALIDATED', slaPolicyId: sla.slaPolicyId ?? null },
      });
      return updated;
    });
  },

  async cancel(actor, user, id, { reasonCodeId, note }) {
    const complaint = await this.getById(user, id);
    assertComplaintTransition(complaint.status, 'CANCELLED');
    return applyComplaintTransition(actor, user, complaint, 'CANCELLED', { reasonCodeId, note, extra: { cancelledAt: new Date() } });
  },

  async close(actor, user, id, { note }) {
    const complaint = await this.getById(user, id);
    assertComplaintTransition(complaint.status, 'CLOSED'); // only from VERIFIED
    return applyComplaintTransition(actor, user, complaint, 'CLOSED', {
      note,
      extra: { closedAt: new Date(), closedByUserId: user.id },
    });
  },

  async reopen(actor, user, id, { reasonCodeId, note }) {
    const complaint = await this.getById(user, id);
    assertComplaintTransition(complaint.status, 'REOPENED');
    const hasClaim = await prisma.claimLine.findUnique({ where: { complaintId: id }, select: { id: true } });
    return applyComplaintTransition(actor, user, complaint, 'REOPENED', {
      reasonCodeId,
      note,
      extra: { reopenCount: { increment: 1 }, requiresFinancialReview: Boolean(hasClaim) },
    });
  },
};

/**
 * Shared transition writer: updates status, writes history + audit, emits an
 * in-app notification event to the logging user (only when there is one).
 * Module-level (object literals cannot hold private methods).
 */
export async function applyComplaintTransition(actor, user, complaint, toStatus, { reasonCodeId, note, extra = {} } = {}) {
  return prisma.$transaction(async (tx) => {
    const updated = await complaintRepository.update(complaint.id, { status: toStatus, ...extra }, tx);
    await complaintRepository.addStatusHistory(
      { complaintId: complaint.id, fromStatus: complaint.status, toStatus, reasonCodeId: reasonCodeId ?? null, note: note ?? null, changedByUserId: user.id },
      tx,
    );
    await writeAudit(tx, {
      ...actor,
      action: `complaint.${toStatus.toLowerCase()}`,
      module: 'complaint',
      entityType: 'Complaint',
      entityId: complaint.id,
      beforeData: { status: complaint.status },
      afterData: { status: toStatus },
    });
    if (complaint.loggedByUserId) {
      await enqueue(tx, {
        eventType: 'notification.inapp',
        aggregateType: 'Complaint',
        aggregateId: complaint.id,
        payload: {
          userId: complaint.loggedByUserId,
          title: `Complaint ${complaint.complaintNo} ${toStatus}`,
          category: 'COMPLAINT',
          entityType: 'Complaint',
          entityId: complaint.id,
        },
      });
    }
    return updated;
  });
}

export default complaintService;
