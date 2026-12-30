/**
 * Purchase-order workflow (MSL / reorder / manual replenishment).
 *
 * Lifecycle: DRAFT -> SUBMITTED -> APPROVED -> RECEIVED, or -> CANCELLED.
 *   - Goods receipt posts INWARD ledger movements that reference the PO
 *     (referenceType='PO', referenceId=poId). Received quantity is therefore
 *     DERIVED from the immutable ledger, never stored in a mutable field — the
 *     ledger stays the single source of truth.
 *   - Receiving MORE than the outstanding (ordered - received) quantity is
 *     rejected. A PO becomes RECEIVED only once every line is fully received.
 *   - Approval and cancellation record the actor (and cancel reason) in the audit
 *     log rather than in editable columns.
 *
 * The reference HSP PO is a quantity/replenishment request (SAP owns pricing, tax
 * and vendor selection), so this models ordered quantities and receipt only;
 * monetary totals and vendor are out of the partner's scope and are not fabricated.
 */
import { prisma } from '../../database/prismaClient.js';
import { purchaseOrderRepository } from './purchaseOrder.repository.js';
import { inventoryRepository } from '../inventory/inventory.repository.js';
import { applyMovement, withConcurrencyRetry } from '../inventory/stockEngine.js';
import { nextCode } from '../../lib/numbering.js';
import { writeAudit } from '../../lib/audit.js';
import { notifyUser } from '../../events/notify.js';
import { resolvePaging } from '../../lib/pagination.js';
import { assertInScope, buildScopeWhere, isGlobal } from '../../lib/scope.js';
import { NotFoundError, RuleViolationError } from '../../lib/errors.js';

/** Attach ordered/received/remaining to each line from the ledger. */
async function withReceipts(po) {
  if (!po) return po;
  const received = await purchaseOrderRepository.receivedByPart(po.id);
  const lines = po.lines.map((l) => {
    const recv = received[l.sparePartId] ?? 0;
    return { ...l, receivedQuantity: recv, remainingQuantity: Math.max(0, l.quantity - recv) };
  });
  const fullyReceived = lines.every((l) => l.remainingQuantity === 0);
  return { ...po, lines, fullyReceived };
}

export const purchaseOrderService = {
  async create(actor, user, input) {
    if (input.branchId) assertInScope(user, { branchId: input.branchId }, { resource: 'branch' });
    if (input.locationId) {
      const loc = await inventoryRepository.findLocationById(input.locationId);
      if (!loc) throw new NotFoundError('destination location');
      assertInScope(user, { branchId: loc.branchId }, { resource: 'location' });
    }
    if (!input.lines || input.lines.length === 0) throw new RuleViolationError('A purchase order needs at least one line');

    return prisma.$transaction(async (tx) => {
      const poNo = await nextCode(tx, 'PO', { defaultPrefix: 'PO', defaultPattern: '{prefix}{yy}{mm}{seq:5}' });
      const po = await purchaseOrderRepository.create(
        {
          poNo,
          type: input.type ?? 'MANUAL',
          status: 'DRAFT',
          branchId: input.branchId ?? null,
          locationId: input.locationId ?? null,
          paymentTerm: input.paymentTerm ?? null,
          poDate: input.poDate ? new Date(input.poDate) : new Date(),
          createdByUserId: user.id,
          lines: { create: input.lines.map((l) => ({ sparePartId: l.sparePartId, quantity: l.quantity, note: l.note ?? null })) },
        },
        tx,
      );
      await writeAudit(tx, { ...actor, action: 'po.create', module: 'inventory', entityType: 'PurchaseOrder', entityId: po.id, afterData: { poNo, type: po.type } });
      return withReceipts(po);
    });
  },

  async submit(actor, user, id) {
    const po = await purchaseOrderRepository.findById(id);
    if (!po) throw new NotFoundError('Purchase order');
    this._assertScope(user, po);
    if (po.status !== 'DRAFT') throw new RuleViolationError(`Only a DRAFT PO can be submitted (is ${po.status})`);
    const updated = await prisma.$transaction(async (tx) => {
      const u = await purchaseOrderRepository.update(id, { status: 'SUBMITTED' }, tx);
      await writeAudit(tx, { ...actor, action: 'po.submit', module: 'inventory', entityType: 'PurchaseOrder', entityId: id });
      return u;
    });
    return withReceipts(updated);
  },

  async approve(actor, user, id) {
    const po = await purchaseOrderRepository.findById(id);
    if (!po) throw new NotFoundError('Purchase order');
    this._assertScope(user, po);
    if (po.status !== 'SUBMITTED') throw new RuleViolationError(`Only a SUBMITTED PO can be approved (is ${po.status})`);
    const updated = await prisma.$transaction(async (tx) => {
      const u = await purchaseOrderRepository.update(id, { status: 'APPROVED' }, tx);
      await writeAudit(tx, { ...actor, action: 'po.approve', module: 'inventory', entityType: 'PurchaseOrder', entityId: id, afterData: { approvedByUserId: user.id, approvedAt: new Date().toISOString() } });
      if (po.createdByUserId && po.createdByUserId !== user.id) {
        await notifyUser(tx, { userId: po.createdByUserId, title: `Purchase order ${po.poNo} approved`, category: 'INVENTORY', entityType: 'PurchaseOrder', entityId: id });
      }
      return u;
    });
    return withReceipts(updated);
  },

  async cancel(actor, user, id, { reason }) {
    const po = await purchaseOrderRepository.findById(id);
    if (!po) throw new NotFoundError('Purchase order');
    this._assertScope(user, po);
    if (po.status === 'RECEIVED' || po.status === 'CANCELLED') throw new RuleViolationError(`A ${po.status} PO cannot be cancelled`);
    const updated = await prisma.$transaction(async (tx) => {
      const u = await purchaseOrderRepository.update(id, { status: 'CANCELLED' }, tx);
      await writeAudit(tx, { ...actor, action: 'po.cancel', module: 'inventory', entityType: 'PurchaseOrder', entityId: id, afterData: { reason: reason ?? null } });
      return u;
    });
    return withReceipts(updated);
  },

  /** Receive goods against an APPROVED PO: INWARD movements, no excess over outstanding. */
  async receive(actor, user, id, { lines }) {
    const po = await purchaseOrderRepository.findById(id);
    if (!po) throw new NotFoundError('Purchase order');
    this._assertScope(user, po);
    if (po.status !== 'APPROVED') throw new RuleViolationError(`Only an APPROVED PO can be received (is ${po.status})`);
    if (!lines || lines.length === 0) throw new RuleViolationError('Provide at least one receipt line');

    const received = await purchaseOrderRepository.receivedByPart(po.id);
    // Validate every receipt line against the authorized outstanding quantity.
    for (const r of lines) {
      const poLine = po.lines.find((l) => l.sparePartId === r.sparePartId);
      if (!poLine) throw new RuleViolationError(`Part ${r.sparePartId} is not on this purchase order`);
      const remaining = poLine.quantity - (received[r.sparePartId] ?? 0);
      if (r.quantity > remaining) {
        throw new RuleViolationError(`Receipt exceeds outstanding quantity for ${poLine.sparePart?.partCode ?? r.sparePartId}: remaining ${remaining}, got ${r.quantity}`);
      }
    }
    const toLocationId = po.locationId;
    if (!toLocationId) throw new RuleViolationError('This PO has no destination location to receive into');

    return withConcurrencyRetry(() =>
      prisma.$transaction(async (tx) => {
        for (const r of lines) {
          await applyMovement(tx, actor, {
            type: 'INWARD',
            sparePartId: r.sparePartId,
            quantity: r.quantity,
            condition: r.condition ?? 'FRESH',
            toLocationId,
            referenceType: 'PO',
            referenceId: po.id,
            note: `goods receipt for PO ${po.poNo}`,
          });
        }
        // Recompute from the ledger inside the tx to decide full receipt.
        const recvAfter = await purchaseOrderRepository.receivedByPart(po.id, tx);
        const fully = po.lines.every((l) => (recvAfter[l.sparePartId] ?? 0) >= l.quantity);
        const updated = await purchaseOrderRepository.update(id, fully ? { status: 'RECEIVED' } : {}, tx);
        await writeAudit(tx, { ...actor, action: 'po.receive', module: 'inventory', entityType: 'PurchaseOrder', entityId: id, afterData: { lines: lines.map((l) => ({ sparePartId: l.sparePartId, quantity: l.quantity })), fully } });
        if (fully && po.createdByUserId && po.createdByUserId !== user.id) {
          await notifyUser(tx, { userId: po.createdByUserId, title: `Purchase order ${po.poNo} fully received`, category: 'INVENTORY', entityType: 'PurchaseOrder', entityId: id });
        }
        return updated;
      }),
    ).then(withReceipts);
  },

  async list(user, query) {
    const paging = resolvePaging(query, ['createdAt', 'poDate', 'status'], 'createdAt');
    const scope = buildScopeWhere(user, { branchField: 'branchId' });
    const where = { AND: [scope] };
    if (query.status) where.AND.push({ status: query.status });
    if (query.type) where.AND.push({ type: query.type });
    if (query.branchId) where.AND.push({ branchId: query.branchId });
    const { rows, total } = await purchaseOrderRepository.list({ where, skip: paging.skip, take: paging.take });
    return { rows, total, page: paging.page, pageSize: paging.pageSize };
  },

  async get(user, id) {
    const po = await purchaseOrderRepository.findById(id);
    if (!po) throw new NotFoundError('Purchase order');
    this._assertScope(user, po);
    return withReceipts(po);
  },

  _assertScope(user, po) {
    if (isGlobal(user)) return;
    assertInScope(user, { branchId: po.branchId ?? po.location?.branchId }, { resource: 'purchase order' });
  },
};

export default purchaseOrderService;
