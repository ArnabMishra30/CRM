/**
 * Inventory service.
 *
 * Invariants (Prompt 4):
 *   - The StockMovement ledger is APPEND-ONLY. Balances are derived state,
 *     mutated ONLY by applying a movement — never edited directly by a caller.
 *   - Every balance change is transactional and guarded by OPTIMISTIC
 *     CONCURRENCY (StockBalance.version): a concurrent deduction that would race
 *     is rejected with CONCURRENCY_CONFLICT and retried, so stock can never be
 *     double-spent or driven negative.
 *   - Reconciliation corrects stock FORWARD via an ADJUSTMENT movement linked to
 *     the reconciliation line — the ledger stays the single source of truth.
 *
 * The DB additionally revokes UPDATE/DELETE on stock_movements from the app role
 * (prisma/sql/revoke-ledger-writes.sql), enforcing immutability at two layers.
 */
import { prisma } from '../../database/prismaClient.js';
import { inventoryRepository } from './inventory.repository.js';
import { complaintRepository } from '../complaint/complaint.repository.js';
import { nextCode } from '../../lib/numbering.js';
import { writeAudit } from '../../lib/audit.js';
import { resolvePaging } from '../../lib/pagination.js';
import { assertInScope, buildScopeWhere } from '../../lib/scope.js';
import { NotFoundError, RuleViolationError } from '../../lib/errors.js';
import { applyMovement, withConcurrencyRetry } from './stockEngine.js';

async function assertLocationInScope(user, locationId, resource) {
  const loc = await inventoryRepository.findLocationById(locationId);
  if (!loc) throw new NotFoundError(resource ?? 'Inventory location');
  assertInScope(user, { branchId: loc.branchId }, { resource: resource ?? 'inventory location' });
  return loc;
}

export const inventoryService = {
  // --- Movements -------------------------------------------------------------
  async recordInward(actor, user, input) {
    await assertLocationInScope(user, input.toLocationId, 'destination location');
    return withConcurrencyRetry(() =>
      prisma.$transaction(async (tx) => {
        const movement = await applyMovement(tx, actor, { ...input, type: 'INWARD' });
        await writeAudit(tx, { ...actor, action: 'inventory.inward', module: 'inventory', entityType: 'StockMovement', entityId: movement.id, afterData: { sparePartId: input.sparePartId, quantity: input.quantity } });
        return movement;
      }),
    );
  },

  async transfer(actor, user, input) {
    await assertLocationInScope(user, input.fromLocationId, 'source location');
    await assertLocationInScope(user, input.toLocationId, 'destination location');
    return withConcurrencyRetry(() =>
      prisma.$transaction(async (tx) => {
        // A transfer is one ledger row touching both ends.
        const movement = await applyMovement(tx, actor, { ...input, type: 'TRANSFER_OUT', toLocationId: input.toLocationId, fromLocationId: input.fromLocationId });
        await writeAudit(tx, { ...actor, action: 'inventory.transfer', module: 'inventory', entityType: 'StockMovement', entityId: movement.id });
        return movement;
      }),
    );
  },

  async adjust(actor, user, input) {
    await assertLocationInScope(user, input.locationId, 'location');
    const signedQty = input.direction === 'DECREASE' ? -Math.abs(input.quantity) : Math.abs(input.quantity);
    return withConcurrencyRetry(() =>
      prisma.$transaction(async (tx) => {
        const movement = await applyMovement(tx, actor, {
          type: 'ADJUSTMENT',
          sparePartId: input.sparePartId,
          quantity: signedQty,
          condition: input.condition ?? 'FRESH',
          fromLocationId: signedQty < 0 ? input.locationId : null,
          toLocationId: signedQty > 0 ? input.locationId : null,
          referenceType: input.referenceType ?? 'MANUAL_ADJUST',
          note: input.note ?? null,
        });
        await writeAudit(tx, { ...actor, action: 'inventory.adjust', module: 'inventory', entityType: 'StockMovement', entityId: movement.id, afterData: { quantity: signedQty } });
        return movement;
      }),
    );
  },

  /** Issue stock from a branch store to a technician's engineer store (van stock). */
  async issueToTechnician(actor, user, input) {
    await assertLocationInScope(user, input.fromLocationId, 'source location');
    const dest = await inventoryRepository.findLocationById(input.toLocationId);
    if (!dest) throw new NotFoundError('technician location');
    if (dest.type !== 'ENGINEER') throw new RuleViolationError('Destination must be an ENGINEER (technician) stock location');
    return withConcurrencyRetry(() =>
      prisma.$transaction(async (tx) => {
        const movement = await applyMovement(tx, actor, {
          type: 'ISSUE_TO_TECH',
          sparePartId: input.sparePartId,
          quantity: input.quantity,
          condition: input.condition ?? 'FRESH',
          mode: input.mode ?? 'NONE',
          fromLocationId: input.fromLocationId,
          fromBinId: input.fromBinId ?? null,
          toLocationId: input.toLocationId,
          technicianId: dest.technicianId ?? null,
          complaintId: input.complaintId ?? null,
          visitId: input.visitId ?? null,
          referenceType: input.complaintId ? 'COMPLAINT' : 'ISSUE',
          referenceId: input.complaintId ?? null,
          note: input.note ?? null,
        });
        await writeAudit(tx, { ...actor, action: 'inventory.issue_to_tech', module: 'inventory', entityType: 'StockMovement', entityId: movement.id, afterData: { sparePartId: input.sparePartId, quantity: input.quantity, toLocationId: input.toLocationId } });
        return movement;
      }),
    );
  },

  /** Technician returns stock to a branch store. FRESH (unused) or FAULTY (defective). */
  async returnFromTechnician(actor, user, input) {
    const from = await inventoryRepository.findLocationById(input.fromLocationId);
    if (!from) throw new NotFoundError('technician location');
    if (from.type !== 'ENGINEER') throw new RuleViolationError('Source must be an ENGINEER (technician) stock location');
    await assertLocationInScope(user, input.toLocationId, 'destination location');
    return withConcurrencyRetry(() =>
      prisma.$transaction(async (tx) => {
        const movement = await applyMovement(tx, actor, {
          type: 'RETURN_FROM_TECH',
          sparePartId: input.sparePartId,
          quantity: input.quantity,
          condition: input.condition ?? 'FRESH',
          fromLocationId: input.fromLocationId,
          toLocationId: input.toLocationId,
          technicianId: from.technicianId ?? null,
          referenceType: 'RETURN',
          note: input.note ?? null,
        });
        await writeAudit(tx, { ...actor, action: 'inventory.return_from_tech', module: 'inventory', entityType: 'StockMovement', entityId: movement.id, afterData: { sparePartId: input.sparePartId, quantity: input.quantity, condition: input.condition ?? 'FRESH' } });
        return movement;
      }),
    );
  },

  /** Receive defective/faulty stock into a location (e.g. from a dealer or field). */
  async defectiveReceive(actor, user, input) {
    await assertLocationInScope(user, input.toLocationId, 'destination location');
    return withConcurrencyRetry(() =>
      prisma.$transaction(async (tx) => {
        const movement = await applyMovement(tx, actor, {
          type: 'DEFECTIVE_RECEIVE',
          sparePartId: input.sparePartId,
          quantity: input.quantity,
          condition: 'FAULTY',
          fromLocationId: input.fromLocationId ?? null,
          toLocationId: input.toLocationId,
          referenceType: input.referenceType ?? 'DEFECTIVE',
          referenceId: input.referenceId ?? null,
          note: input.note ?? null,
        });
        await writeAudit(tx, { ...actor, action: 'inventory.defective_receive', module: 'inventory', entityType: 'StockMovement', entityId: movement.id, afterData: { sparePartId: input.sparePartId, quantity: input.quantity } });
        return movement;
      }),
    );
  },

  /**
   * Authorized stock-condition change at one location (e.g. FAULTY -> FRESH after
   * refurbishment, or FRESH -> FAULTY on damage). NEVER automatic: requires an
   * explicit authorized action, a reason, and two auditable ADJUSTMENT movements
   * (remove from the source condition, add to the target condition). Balances stay
   * ledger-derived and can never go negative.
   */
  async changeCondition(actor, user, input) {
    await assertLocationInScope(user, input.locationId, 'location');
    if (input.fromCondition === input.toCondition) {
      throw new RuleViolationError('fromCondition and toCondition must differ');
    }
    return withConcurrencyRetry(() =>
      prisma.$transaction(async (tx) => {
        const note = `condition change ${input.fromCondition}->${input.toCondition}${input.reasonCodeId ? ` (reason ${input.reasonCodeId})` : ''}${input.note ? `: ${input.note}` : ''}`;
        // remove from source condition
        const out = await applyMovement(tx, actor, {
          type: 'ADJUSTMENT',
          sparePartId: input.sparePartId,
          quantity: -Math.abs(input.quantity),
          condition: input.fromCondition,
          fromLocationId: input.locationId,
          referenceType: 'CONDITION_CHANGE',
          note,
        });
        // add to target condition
        const inn = await applyMovement(tx, actor, {
          type: 'ADJUSTMENT',
          sparePartId: input.sparePartId,
          quantity: Math.abs(input.quantity),
          condition: input.toCondition,
          toLocationId: input.locationId,
          referenceType: 'CONDITION_CHANGE',
          referenceId: out.id,
          note,
        });
        await writeAudit(tx, { ...actor, action: 'inventory.condition_change', module: 'inventory', entityType: 'StockMovement', entityId: out.id, afterData: { sparePartId: input.sparePartId, quantity: input.quantity, from: input.fromCondition, to: input.toCondition, reasonCodeId: input.reasonCodeId ?? null } });
        return { out, in: inn };
      }),
    );
  },

  /**
   * Consume an APPROVED part request against its complaint: deduct stock from a
   * source location via a CONSUME movement, mark the request CONSUMED, and (if
   * the complaint was PARTS_PENDING) return it to IN_PROGRESS.
   */
  async consumePartRequest(actor, user, partRequestId, { fromLocationId, fromBinId, condition = 'FRESH' }) {
    const pr = await complaintRepository.findPartRequestById(partRequestId);
    if (!pr) throw new NotFoundError('Part request');
    if (pr.status !== 'APPROVED') throw new RuleViolationError(`Only an APPROVED part request can be consumed (is ${pr.status})`);
    await assertLocationInScope(user, fromLocationId, 'source location');

    return withConcurrencyRetry(() =>
      prisma.$transaction(async (tx) => {
        const movement = await applyMovement(tx, actor, {
          type: 'CONSUME',
          sparePartId: pr.sparePartId,
          quantity: pr.quantity,
          condition,
          fromLocationId,
          fromBinId: fromBinId ?? null,
          referenceType: 'COMPLAINT',
          referenceId: pr.complaintId,
          complaintId: pr.complaintId,
          visitId: pr.visitId,
          technicianId: pr.requestedByTechId,
          note: 'part consumed on complaint',
        });
        await complaintRepository.updatePartRequest(partRequestId, { status: 'CONSUMED' }, tx);

        const complaint = await complaintRepository.findRawById(pr.complaintId, tx);
        if (complaint && complaint.status === 'PARTS_PENDING') {
          await complaintRepository.update(pr.complaintId, { status: 'IN_PROGRESS' }, tx);
          await complaintRepository.addStatusHistory({ complaintId: pr.complaintId, fromStatus: 'PARTS_PENDING', toStatus: 'IN_PROGRESS', changedByUserId: user.id }, tx);
        }
        await writeAudit(tx, { ...actor, action: 'inventory.consume', module: 'inventory', entityType: 'StockMovement', entityId: movement.id, afterData: { partRequestId, complaintId: pr.complaintId } });
        return { movement, partRequestId };
      }),
    );
  },

  // --- Reads -----------------------------------------------------------------
  async balances(user, { locationId, sparePartId }) {
    const where = {};
    if (locationId) {
      await assertLocationInScope(user, locationId, 'location');
      where.inventoryLocationId = locationId;
    }
    if (sparePartId) where.sparePartId = sparePartId;
    return inventoryRepository.listBalances(where);
  },

  async movements(user, query) {
    const paging = resolvePaging(query, ['occurredAt'], 'occurredAt');
    const where = {};
    if (query.locationId) {
      await assertLocationInScope(user, query.locationId, 'location');
      where.OR = [{ fromLocationId: query.locationId }, { toLocationId: query.locationId }];
    }
    if (query.sparePartId) where.sparePartId = query.sparePartId;
    if (query.complaintId) where.complaintId = query.complaintId;
    if (query.type) where.type = query.type;
    const { rows, total } = await inventoryRepository.listMovements({ where, skip: paging.skip, take: paging.take });
    return { rows, total, page: paging.page, pageSize: paging.pageSize };
  },

  /** List inventory locations within the user's branch scope. */
  async listLocations(user, query = {}) {
    const scopeWhere = buildScopeWhere(user, { branchField: 'branchId' });
    const where = { AND: [scopeWhere] };
    if (query.type) where.AND.push({ type: query.type });
    if (query.branchId) where.AND.push({ branchId: query.branchId });
    return inventoryRepository.listLocations(where);
  },

  /** List stock reconciliations, scoped by the location's branch. */
  async listReconciliations(user, query) {
    const paging = resolvePaging(query, ['startedAt', 'status'], 'startedAt');
    const locScope = buildScopeWhere(user, { branchField: 'branchId' });
    const where = { AND: [{ location: locScope }] };
    if (query.status) where.AND.push({ status: query.status });
    if (query.locationId) where.AND.push({ locationId: query.locationId });
    const { rows, total } = await inventoryRepository.listReconciliations({ where, skip: paging.skip, take: paging.take });
    return { rows, total, page: paging.page, pageSize: paging.pageSize };
  },

  /** List part requests, scoped by the originating complaint's branch/dealer. */
  async listPartRequests(user, query) {
    const paging = resolvePaging(query, ['createdAt', 'status'], 'createdAt');
    const complaintScope = buildScopeWhere(user, { branchField: 'branchId', dealerField: 'dealerId' });
    const where = { AND: [{ complaint: complaintScope }] };
    if (query.status) where.AND.push({ status: query.status });
    if (query.complaintId) where.AND.push({ complaintId: query.complaintId });
    const { rows, total } = await inventoryRepository.listPartRequests({ where, skip: paging.skip, take: paging.take });
    return { rows, total, page: paging.page, pageSize: paging.pageSize };
  },

  // --- Locations & parts master ---------------------------------------------
  async createLocation(actor, user, input) {
    if (input.branchId) assertInScope(user, { branchId: input.branchId }, { resource: 'branch' });
    return prisma.$transaction(async (tx) => {
      const loc = await inventoryRepository.createLocation(input, tx);
      await writeAudit(tx, { ...actor, action: 'inventory.location.create', module: 'inventory', entityType: 'InventoryLocation', entityId: loc.id });
      return loc;
    });
  },

  async createSparePart(actor, _user, input) {
    return prisma.$transaction(async (tx) => {
      const part = await inventoryRepository.createSparePart(input, tx);
      await writeAudit(tx, { ...actor, action: 'inventory.part.create', module: 'inventory', entityType: 'SparePart', entityId: part.id, afterData: { partCode: part.partCode } });
      return part;
    });
  },

  async listSpareParts(_user, query) {
    const paging = resolvePaging(query, ['partCode', 'name', 'createdAt'], 'partCode');
    const where = { ...(query.activeOnly ? { isActive: true, isDiscontinued: false } : {}) };
    if (query.search) {
      where.OR = [
        { partCode: { contains: query.search, mode: 'insensitive' } },
        { name: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    const { rows, total } = await inventoryRepository.listSpareParts({ where, skip: paging.skip, take: paging.take, orderBy: paging.orderBy });
    return { rows, total, page: paging.page, pageSize: paging.pageSize };
  },

  // --- Reconciliation --------------------------------------------------------
  async openReconciliation(actor, user, { locationId, note }) {
    await assertLocationInScope(user, locationId, 'location');
    return prisma.$transaction(async (tx) => {
      const reconNo = await nextCode(tx, 'RECON', { defaultPrefix: 'RC', defaultPattern: '{prefix}{yy}{mm}{seq:5}' });
      const recon = await inventoryRepository.createReconciliation({ reconNo, locationId, status: 'OPEN', startedByUserId: user.id, note: note ?? null }, tx);
      await writeAudit(tx, { ...actor, action: 'inventory.recon.open', module: 'inventory', entityType: 'StockReconciliation', entityId: recon.id });
      return recon;
    });
  },

  async addReconciliationCount(actor, user, reconciliationId, { sparePartId, condition = 'FRESH', countedQty }) {
    const recon = await inventoryRepository.findReconciliationById(reconciliationId);
    if (!recon) throw new NotFoundError('Reconciliation');
    if (recon.status === 'CLOSED') throw new RuleViolationError('Reconciliation is closed');
    await assertLocationInScope(user, recon.locationId, 'location');

    const balance = await inventoryRepository.findBalance(
      { inventoryLocationId: recon.locationId, storageBinId: null, sparePartId, condition },
      prisma,
    );
    const systemQty = balance?.quantity ?? 0;
    return prisma.$transaction(async (tx) => {
      const line = await inventoryRepository.createReconciliationLine(
        { reconciliationId, sparePartId, condition, systemQty, countedQty, variance: countedQty - systemQty },
        tx,
      );
      await inventoryRepository.updateReconciliation(reconciliationId, { status: 'COUNTED' }, tx);
      await writeAudit(tx, { ...actor, action: 'inventory.recon.count', module: 'inventory', entityType: 'StockReconciliationLine', entityId: line.id, afterData: { systemQty, countedQty } });
      return line;
    });
  },

  /** Close a reconciliation: post an ADJUSTMENT movement for each variance line. */
  async closeReconciliation(actor, user, reconciliationId) {
    const recon = await inventoryRepository.findReconciliationById(reconciliationId);
    if (!recon) throw new NotFoundError('Reconciliation');
    if (recon.status === 'CLOSED') throw new RuleViolationError('Reconciliation already closed');
    await assertLocationInScope(user, recon.locationId, 'location');

    return withConcurrencyRetry(() =>
      prisma.$transaction(async (tx) => {
        for (const line of recon.lines) {
          if (line.variance === 0 || line.adjustmentMovementId) continue;
          const movement = await applyMovement(tx, actor, {
            type: 'ADJUSTMENT',
            sparePartId: line.sparePartId,
            quantity: line.variance, // signed: + adds, - removes
            condition: line.condition,
            fromLocationId: line.variance < 0 ? recon.locationId : null,
            toLocationId: line.variance > 0 ? recon.locationId : null,
            referenceType: 'RECON',
            referenceId: reconciliationId,
            note: `reconciliation ${recon.reconNo} adjustment`,
          });
          await inventoryRepository.updateReconciliationLine(line.id, { adjustmentMovementId: movement.id, approvedByUserId: user.id }, tx);
        }
        const closed = await inventoryRepository.updateReconciliation(reconciliationId, { status: 'CLOSED', closedByUserId: user.id, closedAt: new Date() }, tx);
        await writeAudit(tx, { ...actor, action: 'inventory.recon.close', module: 'inventory', entityType: 'StockReconciliation', entityId: reconciliationId });
        return closed;
      }),
    );
  },
};

export default inventoryService;
