/**
 * Shared helpers for quotations and sales: who the selling technician is (scope),
 * resolving an item + its tax config, and turning request lines into validated,
 * snapshotted priced lines. Centralised so a quotation and the sale it converts
 * to price items identically.
 */
import { salesRepository as repo } from './sales.repository.js';
import { computeLine } from './sales.pricing.js';
import { permissionSatisfies } from '../rbac/rbac.service.js';
import { isGlobal } from '../../lib/scope.js';
import { RuleViolationError, ForbiddenError, NotFoundError, ErrorCodes } from '../../lib/errors.js';

export function canOverrideDiscount(user) {
  return permissionSatisfies(user.permissions, 'sales:discount:override');
}

/** Resolve the caller's sales access scope (global / branches / own technician). */
export async function salesScope(user, client) {
  if (isGlobal(user)) return { global: true, branchIds: [], selfTechId: null };
  const branchIds = user.scopes?.branchIds ? [...user.scopes.branchIds] : [];
  let selfTechId = null;
  if (user.scopes?.self) {
    const own = await repo.technicianByUserId(user.id, client);
    selfTechId = own?.id ?? null;
  }
  return { global: false, branchIds, selfTechId };
}

/** A Prisma where-fragment restricting quotations/sales to the user's scope. */
export function scopeWhere(sc) {
  if (sc.global) return {};
  const ors = [];
  if (sc.branchIds.length) ors.push({ branchId: { in: sc.branchIds } });
  if (sc.selfTechId) ors.push({ technicianId: sc.selfTechId });
  if (!ors.length) return { id: '__scope_denies_all__' };
  return ors.length === 1 ? ors[0] : { OR: ors };
}

/** Guard a single loaded quotation/sale against the user's scope. */
export function assertScope(sc, record) {
  if (sc.global) return;
  if (record.branchId != null && sc.branchIds.includes(record.branchId)) return;
  if (sc.selfTechId && record.technicianId === sc.selfTechId) return;
  throw new ForbiddenError('This record is outside your access scope', ErrorCodes.OUT_OF_SCOPE);
}

/**
 * Resolve the Technician the document is for. A technician (SELF scope, no
 * global) can only act as themselves; a manager (global) may name any technician.
 */
export async function resolveTechnician(user, bodyTechnicianId, client) {
  const own = await repo.technicianByUserId(user.id, client);
  if (isGlobal(user)) {
    if (bodyTechnicianId) {
      const t = await repo.technicianById(bodyTechnicianId, client);
      if (!t) throw new NotFoundError('Technician');
      return t;
    }
    if (own) return own;
    throw new RuleViolationError('Specify a technicianId for this sale');
  }
  if (!own) throw new ForbiddenError('Only a technician can create quotations/sales for themselves', ErrorCodes.OUT_OF_SCOPE);
  if (bodyTechnicianId && bodyTechnicianId !== own.id) {
    throw new ForbiddenError('You can only create quotations/sales for yourself', ErrorCodes.OUT_OF_SCOPE);
  }
  return own;
}

async function resolveItemAndTax(tx, line) {
  if (line.itemKind === 'PRODUCT') {
    const p = await repo.findProductModel(line.productModelId, tx);
    if (!p) throw new NotFoundError('Product');
    if (p.isDiscontinued) throw new RuleViolationError(`Product "${p.name}" is discontinued and cannot be sold`);
    if (p.sellable === false) throw new RuleViolationError(`Product "${p.name}" is not marked sellable`);
    const taxConfig = p.gstTaxConfigId ? await repo.findTaxConfigById(p.gstTaxConfigId, tx) : null;
    return { item: p, taxConfig, itemKind: 'PRODUCT', productModelId: p.id, sparePartId: null, itemName: p.name, itemCode: p.code, imageUrl: null, categoryId: p.categoryId ?? null, taxConfigId: taxConfig?.id ?? null };
  }
  // SPARE_PART
  const sp = await repo.findSparePart(line.sparePartId, tx);
  if (!sp) throw new NotFoundError('Spare part');
  if (sp.isDiscontinued) throw new RuleViolationError(`Spare part "${sp.name}" is discontinued and cannot be sold`);
  let taxConfig = sp.gstTaxConfigId ? await repo.findTaxConfigById(sp.gstTaxConfigId, tx) : null;
  if (!taxConfig && sp.hsnCode) taxConfig = await repo.findActiveTaxConfigByHsn(sp.hsnCode, new Date(), tx);
  return { item: sp, taxConfig, itemKind: 'SPARE_PART', productModelId: null, sparePartId: sp.id, itemName: sp.name, itemCode: sp.partCode, imageUrl: null, categoryId: null, taxConfigId: taxConfig?.id ?? null };
}

/**
 * Build validated, snapshotted rich lines from request lines.
 * @returns array of rich line objects (superset of both the quotation- and
 *          sale-line column shapes, plus categoryId/taxConfigId for downstream).
 */
export async function buildRichLines(tx, user, inputLines, interState = false) {
  if (!Array.isArray(inputLines) || inputLines.length === 0) throw new RuleViolationError('At least one line is required');
  const allowOverride = canOverrideDiscount(user);
  const rich = [];
  for (const line of inputLines) {
    const resolved = await resolveItemAndTax(tx, line);
    // Admin-fixed pricing: when the caller doesn't specify a discount, fall back
    // to the item master's standing "ongoing discount". A technician's simple
    // bill never sends a discount, so the admin-configured offer always applies;
    // a manager may still pass an explicit discount (subject to override limits).
    const discountType = line.discountType ?? resolved.item.offerDiscountType ?? 'NONE';
    const discountValue =
      line.discountValue ?? (resolved.item.offerDiscountValue != null ? Number(resolved.item.offerDiscountValue) : 0);
    const computed = computeLine({
      item: resolved.item,
      taxConfig: resolved.taxConfig,
      input: { quantity: line.quantity, discountType, discountValue, interState, noCharge: Boolean(line.noCharge) },
      allowOverride,
    });
    rich.push({
      itemKind: resolved.itemKind,
      productModelId: resolved.productModelId,
      sparePartId: resolved.sparePartId,
      itemName: resolved.itemName,
      itemCode: resolved.itemCode,
      imageUrl: resolved.imageUrl,
      categoryId: resolved.categoryId,
      taxConfigId: resolved.taxConfigId,
      ...computed,
    });
  }
  return rich;
}

export function toQuotationLineData(r) {
  return {
    itemKind: r.itemKind,
    productModelId: r.productModelId,
    sparePartId: r.sparePartId,
    itemName: r.itemName,
    itemCode: r.itemCode,
    imageUrl: r.imageUrl,
    quantity: r.quantity,
    unitListPrice: r.unitListPrice,
    discountType: r.discountType,
    discountValue: r.discountValue,
    unitDiscount: r.unitDiscount,
    unitOfferPrice: r.unitOfferPrice,
    taxConfigId: r.taxConfigId,
    taxRatePct: r.taxRatePct,
    taxAmount: r.taxAmount,
    lineSubtotal: r.lineSubtotal,
    lineTotal: r.lineTotal,
  };
}

export function toSaleLineData(r) {
  return {
    itemKind: r.itemKind,
    productModelId: r.productModelId,
    sparePartId: r.sparePartId,
    itemName: r.itemName,
    itemCode: r.itemCode,
    quantity: r.quantity,
    unitListPrice: r.unitListPrice,
    unitDiscount: r.unitDiscount,
    unitOfferPrice: r.unitOfferPrice,
    taxRatePct: r.taxRatePct,
    taxAmount: r.taxAmount,
    lineSubtotal: r.lineSubtotal,
    lineTotal: r.lineTotal,
  };
}
