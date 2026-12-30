/**
 * Shared stock-ledger engine.
 *
 * The ONE place that mutates stock. Every stock change is an append-only
 * StockMovement row; balances are derived state updated ONLY here, guarded by
 * optimistic concurrency (StockBalance.version) so stock can never be
 * double-spent or driven negative. Challans, purchase-order receipts, retail
 * sales, reconciliation and direct inventory ops all post movements through
 * `applyMovement` inside their own transaction — they never touch balances
 * directly. Keeping this in one module avoids divergent ledger logic.
 */
import { inventoryRepository } from './inventory.repository.js';
import { nextCode } from '../../lib/numbering.js';
import { RuleViolationError, ConcurrencyError } from '../../lib/errors.js';

// Movement types that ADD at the destination vs REMOVE at the source.
export const INCREMENT_AT_TO = new Set(['INWARD', 'TRANSFER_IN', 'RETURN_FROM_TECH', 'DEFECTIVE_RECEIVE']);
// RETURN_FROM_TECH removes from the van (from) AND adds to the store (to): it must
// appear in BOTH sets, or a return would create stock at the destination from nothing.
export const DECREMENT_AT_FROM = new Set(['ISSUE_TO_TECH', 'RETURN_FROM_TECH', 'TRANSFER_OUT', 'CHALLAN_OUT', 'RETAIL_SALE', 'CONSUME']);

/** Apply a signed delta to one (location,bin,part,condition) balance, versioned. */
export async function adjustBalance(tx, { locationId, binId, partId, condition, delta }) {
  const existing = await inventoryRepository.findBalance(
    { inventoryLocationId: locationId, storageBinId: binId, sparePartId: partId, condition },
    tx,
  );

  if (!existing) {
    if (delta < 0) throw new RuleViolationError('Insufficient stock: no balance exists to deduct from');
    return inventoryRepository.createBalance(
      { inventoryLocationId: locationId, storageBinId: binId ?? null, sparePartId: partId, condition, quantity: delta, version: 0 },
      tx,
    );
  }

  const newQty = existing.quantity + delta;
  if (newQty < 0) {
    throw new RuleViolationError(`Insufficient stock: have ${existing.quantity}, need ${-delta}`);
  }
  const res = await inventoryRepository.updateBalanceVersioned(existing.id, existing.version, newQty, tx);
  if (res.count === 0) {
    // Someone else moved this balance between our read and write.
    throw new ConcurrencyError('Stock balance changed concurrently; please retry');
  }
  return existing.id;
}

/**
 * Apply ONE movement inside an open transaction: insert the immutable ledger row
 * and update the affected balances. Direction is derived from the type and the
 * presence of from/to locations.
 */
export async function applyMovement(tx, actor, input) {
  const movementNo = await nextCode(tx, 'STOCKMOVE', { defaultPrefix: 'SM', defaultPattern: '{prefix}{yy}{mm}{seq:6}' });
  const movement = await inventoryRepository.createMovement(
    {
      movementNo,
      type: input.type,
      sparePartId: input.sparePartId,
      quantity: input.quantity,
      condition: input.condition ?? 'FRESH',
      mode: input.mode ?? 'NONE',
      fromLocationId: input.fromLocationId ?? null,
      toLocationId: input.toLocationId ?? null,
      fromBinId: input.fromBinId ?? null,
      toBinId: input.toBinId ?? null,
      referenceType: input.referenceType ?? null,
      referenceId: input.referenceId ?? null,
      complaintId: input.complaintId ?? null,
      visitId: input.visitId ?? null,
      technicianId: input.technicianId ?? null,
      challanId: input.challanId ?? null,
      note: input.note ?? null,
      performedByUserId: actor.actorUserId ?? null,
    },
    tx,
  );

  const removesAtFrom = DECREMENT_AT_FROM.has(input.type) || (input.type === 'ADJUSTMENT' && input.quantity < 0);
  const addsAtTo = INCREMENT_AT_TO.has(input.type) || (input.type === 'ADJUSTMENT' && input.quantity > 0);
  const absQty = Math.abs(input.quantity);

  if (input.fromLocationId && (removesAtFrom || input.type === 'TRANSFER_OUT')) {
    await adjustBalance(tx, { locationId: input.fromLocationId, binId: input.fromBinId ?? null, partId: input.sparePartId, condition: input.condition ?? 'FRESH', delta: -absQty });
  }
  if (input.toLocationId && (addsAtTo || input.type === 'ISSUE_TO_TECH' || input.type === 'TRANSFER_IN' || input.type === 'RETURN_FROM_TECH')) {
    await adjustBalance(tx, { locationId: input.toLocationId, binId: input.toBinId ?? null, partId: input.sparePartId, condition: input.condition ?? 'FRESH', delta: absQty });
  }

  return movement;
}

/** Retry a transaction body a few times when it fails on optimistic concurrency. */
export async function withConcurrencyRetry(fn, attempts = 3) {
  let lastErr;
  for (let i = 0; i < attempts; i += 1) {
    try {
      return await fn();
    } catch (err) {
      if (err instanceof ConcurrencyError) {
        lastErr = err;
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}
