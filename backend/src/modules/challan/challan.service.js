/**
 * Challan (gate pass) lifecycle — the business process for moving spares out of a
 * store with a document, including the Returnable (RGP) and Non-Returnable (NRGP)
 * gate-pass workflows used for defective-part returns and inter-location transfer.
 *
 * Lifecycle (status): DRAFT -> DISPATCHED -> (RGP only) RECEIVED -> SETTLED.
 *   - create:   DRAFT, lines captured, NO stock moved yet.
 *   - dispatch: goods leave the source — one CHALLAN_OUT ledger movement per line
 *               (stock validated + deducted). Sets dispatchedAt. Idempotent via status.
 *   - receive:  RGP/TRANSFER/RETURN — goods arrive at the destination — one
 *               TRANSFER_IN (FRESH) or DEFECTIVE_RECEIVE (FAULTY) movement per line.
 *   - settle:   closes the gate pass (RGP outstanding return cleared).
 *
 * RGP vs NRGP is a genuine lifecycle difference, not a label: an NRGP never
 * returns (dispatch -> settle), while an RGP is outstanding until received and
 * is flagged OVERDUE once the return window elapses.
 *
 * All stock mutation goes through the shared stockEngine (append-only ledger +
 * optimistic concurrency + no-negative-stock). Finalized challans/movements are
 * never edited — a correction is a new movement.
 */
import { prisma } from '../../database/prismaClient.js';
import { challanRepository } from './challan.repository.js';
import { inventoryRepository } from '../inventory/inventory.repository.js';
import { applyMovement, withConcurrencyRetry } from '../inventory/stockEngine.js';
import { nextCode } from '../../lib/numbering.js';
import { writeAudit } from '../../lib/audit.js';
import { resolvePaging } from '../../lib/pagination.js';
import { assertInScope, buildScopeWhere, isGlobal } from '../../lib/scope.js';
import { NotFoundError, RuleViolationError } from '../../lib/errors.js';

// Returnable gate passes are expected back within this window; past it an
// outstanding RGP is OVERDUE. (A configurable BusinessPolicy can override later.)
export const RGP_RETURN_WINDOW_DAYS = 30;

async function assertLocationInScope(user, locationId, resource) {
  const loc = await inventoryRepository.findLocationById(locationId);
  if (!loc) throw new NotFoundError(resource ?? 'Inventory location');
  assertInScope(user, { branchId: loc.branchId }, { resource: resource ?? 'inventory location' });
  return loc;
}

/** Decorate a challan with derived outstanding/overdue flags (RGP). */
function decorate(challan) {
  if (!challan) return challan;
  const isRgp = challan.mode === 'RGP';
  const outstanding = isRgp && challan.status === 'DISPATCHED' && !challan.settled;
  let overdue = false;
  let expectedReturnBy = null;
  if (isRgp && challan.dispatchedAt) {
    expectedReturnBy = new Date(new Date(challan.dispatchedAt).getTime() + RGP_RETURN_WINDOW_DAYS * 86_400_000);
    overdue = outstanding && Date.now() > expectedReturnBy.getTime();
  }
  return { ...challan, outstanding, overdue, expectedReturnBy };
}

export const challanService = {
  async create(actor, user, input) {
    await assertLocationInScope(user, input.fromLocationId, 'source location');
    const dest = await inventoryRepository.findLocationById(input.toLocationId);
    if (!dest) throw new NotFoundError('destination location');
    if (!input.lines || input.lines.length === 0) throw new RuleViolationError('A challan needs at least one line');

    return prisma.$transaction(async (tx) => {
      const challanNo = await nextCode(tx, 'CHALLAN', { defaultPrefix: 'CH', defaultPattern: '{prefix}{yy}{mm}{seq:5}' });
      const challan = await challanRepository.create(
        {
          challanNo,
          type: input.type,
          mode: input.mode ?? 'NONE',
          status: 'DRAFT',
          fromLocationId: input.fromLocationId,
          toLocationId: input.toLocationId,
          courierName: input.courierName ?? null,
          lrNo: input.lrNo ?? null,
          transporter: input.transporter ?? null,
          createdByUserId: user.id,
          lines: {
            create: input.lines.map((l) => ({
              sparePartId: l.sparePartId,
              quantity: l.quantity,
              condition: l.condition ?? 'FAULTY',
              note: l.note ?? null,
            })),
          },
        },
        tx,
      );
      await writeAudit(tx, { ...actor, action: 'challan.create', module: 'inventory', entityType: 'Challan', entityId: challan.id, afterData: { challanNo, type: input.type, mode: input.mode ?? 'NONE' } });
      return decorate(challan);
    });
  },

  async dispatch(actor, user, id) {
    const challan = await challanRepository.findById(id);
    if (!challan) throw new NotFoundError('Challan');
    await assertLocationInScope(user, challan.fromLocationId, 'source location');
    if (!['DRAFT', 'PENDING_DISPATCH'].includes(challan.status)) {
      throw new RuleViolationError(`Only a DRAFT challan can be dispatched (is ${challan.status})`);
    }
    return withConcurrencyRetry(() =>
      prisma.$transaction(async (tx) => {
        for (const line of challan.lines) {
          await applyMovement(tx, actor, {
            type: 'CHALLAN_OUT',
            sparePartId: line.sparePartId,
            quantity: line.quantity,
            condition: line.condition,
            mode: challan.mode,
            fromLocationId: challan.fromLocationId,
            referenceType: 'CHALLAN',
            referenceId: challan.id,
            challanId: challan.id,
            note: `challan ${challan.challanNo} dispatch`,
          });
        }
        const updated = await challanRepository.update(id, { status: 'DISPATCHED', dispatchedAt: new Date() }, tx);
        await writeAudit(tx, { ...actor, action: 'challan.dispatch', module: 'inventory', entityType: 'Challan', entityId: id });
        return decorate(updated);
      }),
    );
  },

  async receive(actor, user, id) {
    const challan = await challanRepository.findById(id);
    if (!challan) throw new NotFoundError('Challan');
    if (challan.mode === 'NRGP') throw new RuleViolationError('An NRGP (non-returnable) challan is not received back — settle it instead');
    await assertLocationInScope(user, challan.toLocationId, 'destination location');
    if (challan.status !== 'DISPATCHED') {
      throw new RuleViolationError(`Only a DISPATCHED challan can be received (is ${challan.status})`);
    }
    return withConcurrencyRetry(() =>
      prisma.$transaction(async (tx) => {
        for (const line of challan.lines) {
          await applyMovement(tx, actor, {
            type: line.condition === 'FAULTY' ? 'DEFECTIVE_RECEIVE' : 'TRANSFER_IN',
            sparePartId: line.sparePartId,
            quantity: line.quantity,
            condition: line.condition,
            mode: challan.mode,
            toLocationId: challan.toLocationId,
            referenceType: 'CHALLAN',
            referenceId: challan.id,
            challanId: challan.id,
            note: `challan ${challan.challanNo} receive`,
          });
        }
        const updated = await challanRepository.update(id, { status: 'RECEIVED', receivedAt: new Date() }, tx);
        await writeAudit(tx, { ...actor, action: 'challan.receive', module: 'inventory', entityType: 'Challan', entityId: id });
        return decorate(updated);
      }),
    );
  },

  async settle(actor, user, id) {
    const challan = await challanRepository.findById(id);
    if (!challan) throw new NotFoundError('Challan');
    await assertLocationInScope(user, challan.fromLocationId, 'source location');
    if (challan.settled) throw new RuleViolationError('Challan already settled');
    const canSettle = challan.status === 'RECEIVED' || (challan.mode === 'NRGP' && challan.status === 'DISPATCHED');
    if (!canSettle) throw new RuleViolationError(`Challan cannot be settled from ${challan.status}`);
    return prisma.$transaction(async (tx) => {
      const updated = await challanRepository.update(id, { status: 'SETTLED', settled: true }, tx);
      await writeAudit(tx, { ...actor, action: 'challan.settle', module: 'inventory', entityType: 'Challan', entityId: id });
      return decorate(updated);
    });
  },

  async list(user, query) {
    const paging = resolvePaging(query, ['createdAt', 'dispatchedAt', 'status'], 'createdAt');
    const scope = buildScopeWhere(user, { branchField: 'branchId' });
    const where = { AND: [{ fromLocation: scope }] };
    if (query.status) where.AND.push({ status: query.status });
    if (query.type) where.AND.push({ type: query.type });
    if (query.mode) where.AND.push({ mode: query.mode });
    if (query.fromLocationId) where.AND.push({ fromLocationId: query.fromLocationId });
    const { rows, total } = await challanRepository.list({ where, skip: paging.skip, take: paging.take });
    return { rows: rows.map(decorate), total, page: paging.page, pageSize: paging.pageSize };
  },

  async get(user, id) {
    const challan = await challanRepository.findById(id);
    if (!challan) throw new NotFoundError('Challan');
    if (!isGlobal(user)) assertInScope(user, { branchId: challan.fromLocation?.branchId }, { resource: 'challan' });
    return decorate(challan);
  },

  /** Outstanding (dispatched, not settled) RGP challans, with overdue flags. */
  async outstandingRgp(user) {
    const scope = buildScopeWhere(user, { branchField: 'branchId' });
    const rows = await challanRepository.listAll({ AND: [{ fromLocation: scope }, { mode: 'RGP' }, { status: 'DISPATCHED' }, { settled: false }] });
    return rows.map(decorate);
  },
};

export default challanService;
