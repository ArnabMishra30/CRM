/**
 * Pure line-pricing for quotations and sales. The customer-facing price is NEVER
 * taken from the client: the list price comes from the item master, the discount
 * is validated against the item's configured limits (max discount %, minimum
 * selling price), and only an authorized override may breach those limits. Tax
 * comes from the effective GstTaxConfig. The computed snapshot is frozen onto the
 * line so a later master-price change never alters a historical quote/sale.
 */
import { toMoney, multiplyMoney, percentOf, Decimal } from '../../lib/money.js';
import { RuleViolationError } from '../../lib/errors.js';

/** Resolve the item's configured list price (list > mrp > salePrice). */
export function resolveListPrice(item) {
  const v = item.listPrice ?? item.mrp ?? item.salePrice ?? null;
  return v == null ? null : toMoney(v);
}

/**
 * Compute one priced line.
 * @param item   { listPrice?, mrp?, salePrice?, minSellingPrice?, maxDiscountPct?, name, code }
 * @param taxConfig { cgstRate, sgstRate, igstRate } | null
 * @param input  { quantity, discountType, discountValue, interState? }
 * @param allowOverride boolean — may breach max discount / min selling price
 */
export function computeLine({ item, taxConfig, input, allowOverride = false }) {
  const quantity = Number(input.quantity ?? 1);
  if (!Number.isInteger(quantity) || quantity <= 0) throw new RuleViolationError('Quantity must be a positive whole number');

  const unitListPrice = resolveListPrice(item);
  if (unitListPrice == null) throw new RuleViolationError(`No price is configured for "${item.name ?? item.code ?? 'item'}"; set a list price or MRP first`);

  // Warranty / no-charge line: given to the customer for free. The list price is
  // still snapshotted (shown struck-through on the bill) and the item is kept so
  // stock is deducted on confirm, but nothing is charged and the discount
  // guard-rails (min selling price / max discount) do not apply.
  if (input.noCharge) {
    const list = toMoney(unitListPrice);
    return {
      quantity,
      unitListPrice: list,
      discountType: 'FIXED',
      discountValue: list,
      unitDiscount: list,
      unitOfferPrice: toMoney(0),
      gstInclusive: false,
      taxRatePct: new Decimal(0).toDecimalPlaces(2),
      taxAmount: toMoney(0),
      lineSubtotal: toMoney(0),
      lineTotal: toMoney(0),
      noCharge: true,
    };
  }

  const discountType = input.discountType ?? 'NONE';
  const discountValue = new Decimal(input.discountValue ?? 0);
  if (discountValue.lt(0)) throw new RuleViolationError('Discount cannot be negative');

  let unitDiscount;
  if (discountType === 'PERCENT') {
    if (discountValue.gt(100)) throw new RuleViolationError('Discount percent cannot exceed 100');
    unitDiscount = percentOf(unitListPrice, discountValue);
  } else if (discountType === 'FIXED') {
    unitDiscount = toMoney(discountValue);
  } else {
    unitDiscount = toMoney(0);
  }
  if (new Decimal(unitDiscount).gt(unitListPrice)) throw new RuleViolationError('Discount cannot exceed the list price');

  const unitOfferPrice = toMoney(new Decimal(unitListPrice).sub(unitDiscount));

  // Enforce configured limits unless an authorized override is in effect.
  const effectivePct = unitListPrice.gt(0) ? new Decimal(unitDiscount).div(unitListPrice).mul(100) : new Decimal(0);
  if (!allowOverride) {
    if (item.maxDiscountPct != null && effectivePct.gt(new Decimal(item.maxDiscountPct).plus('0.001'))) {
      throw new RuleViolationError(`Discount ${effectivePct.toFixed(2)}% exceeds the allowed maximum of ${new Decimal(item.maxDiscountPct).toFixed(2)}% for this item`);
    }
    if (item.minSellingPrice != null && unitOfferPrice.lt(new Decimal(item.minSellingPrice))) {
      throw new RuleViolationError(`Offer price ${unitOfferPrice.toFixed(2)} is below the minimum selling price ${new Decimal(item.minSellingPrice).toFixed(2)} for this item`);
    }
  }

  // GST: a direct per-item rate (input override > item.gstRatePct) takes
  // precedence over the HSN tax config. When the configured prices are
  // GST-inclusive, the tax is backed out of the offer price instead of added.
  let taxRatePct = new Decimal(0);
  if (input.gstRatePct != null) taxRatePct = new Decimal(input.gstRatePct);
  else if (item.gstRatePct != null) taxRatePct = new Decimal(item.gstRatePct);
  else if (taxConfig) {
    taxRatePct = input.interState
      ? new Decimal(taxConfig.igstRate ?? 0)
      : new Decimal(taxConfig.cgstRate ?? 0).plus(taxConfig.sgstRate ?? 0);
  }
  const inclusive = input.gstInclusive ?? item.priceGstInclusive ?? false;

  const grossLine = multiplyMoney(unitOfferPrice, quantity);
  let lineSubtotal; // taxable value
  let taxAmount;
  let lineTotal;
  if (inclusive && taxRatePct.gt(0)) {
    const divisor = new Decimal(1).plus(taxRatePct.div(100));
    lineSubtotal = toMoney(new Decimal(grossLine).div(divisor));
    taxAmount = toMoney(new Decimal(grossLine).sub(lineSubtotal));
    lineTotal = toMoney(grossLine);
  } else {
    lineSubtotal = grossLine;
    taxAmount = percentOf(lineSubtotal, taxRatePct);
    lineTotal = toMoney(new Decimal(lineSubtotal).plus(taxAmount));
  }

  return {
    quantity,
    unitListPrice: toMoney(unitListPrice),
    discountType,
    discountValue: toMoney(discountValue),
    unitDiscount: toMoney(unitDiscount),
    unitOfferPrice,
    gstInclusive: inclusive,
    taxRatePct: taxRatePct.toDecimalPlaces(2),
    taxAmount,
    lineSubtotal,
    lineTotal,
  };
}

/**
 * Compute the taxable value + GST for a service/labour charge entered by admin.
 * `amount` is the figure entered; when `inclusive` it already contains the GST
 * (backed out), otherwise GST is added on top. A zero rate means no tax.
 */
export function computeServiceCharge({ amount, gstPct, inclusive = false } = {}) {
  const entered = new Decimal(amount ?? 0);
  const rate = new Decimal(gstPct ?? 0);
  if (entered.lte(0)) {
    return { amount: toMoney(0), taxable: toMoney(0), tax: toMoney(0), total: toMoney(0), gstPct: toMoney(0), inclusive };
  }
  if (rate.lte(0)) {
    const a = toMoney(entered);
    return { amount: a, taxable: a, tax: toMoney(0), total: a, gstPct: toMoney(0), inclusive };
  }
  if (inclusive) {
    const divisor = new Decimal(1).plus(rate.div(100));
    const taxable = toMoney(entered.div(divisor));
    const tax = toMoney(entered.sub(taxable));
    return { amount: toMoney(entered), taxable, tax, total: toMoney(entered), gstPct: rate.toDecimalPlaces(2), inclusive };
  }
  const taxable = toMoney(entered);
  const tax = percentOf(taxable, rate);
  return { amount: taxable, taxable, tax, total: toMoney(new Decimal(taxable).plus(tax)), gstPct: rate.toDecimalPlaces(2), inclusive };
}

/** Sum priced lines into document totals. */
export function sumTotals(lines) {
  let subtotal = new Decimal(0);
  let discountTotal = new Decimal(0);
  let taxTotal = new Decimal(0);
  for (const l of lines) {
    subtotal = subtotal.plus(l.lineSubtotal);
    discountTotal = discountTotal.plus(new Decimal(l.unitDiscount).mul(l.quantity));
    taxTotal = taxTotal.plus(l.taxAmount);
  }
  return {
    subtotal: toMoney(subtotal),
    discountTotal: toMoney(discountTotal),
    taxTotal: toMoney(taxTotal),
    grandTotal: toMoney(subtotal.plus(taxTotal)),
  };
}
