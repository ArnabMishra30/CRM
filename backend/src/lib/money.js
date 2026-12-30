/**
 * Money and rate helpers built on Prisma.Decimal (NOT JS floats — currency math
 * must never lose precision). Money columns are Decimal(14,2); rates Decimal(6,3).
 *
 * All tax, SSI payout and company-code values are DATA (configured per customer
 * in GstTaxConfig / PayoutMatrix / CompanyCode), never constants here. These
 * helpers only do arithmetic; they do not know any rate.
 */
import { Prisma } from '@prisma/client';

const { Decimal } = Prisma;

export const ZERO = new Decimal(0);

export function toMoney(value) {
  return new Decimal(value ?? 0).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

export function toRate(value) {
  return new Decimal(value ?? 0).toDecimalPlaces(3, Decimal.ROUND_HALF_UP);
}

export function sumMoney(values) {
  return toMoney(values.reduce((acc, v) => acc.add(new Decimal(v ?? 0)), ZERO));
}

/** amount * (rate/100), rounded to money. For a percentage tax/discount rate. */
export function percentOf(amount, ratePercent) {
  return toMoney(new Decimal(amount ?? 0).mul(new Decimal(ratePercent ?? 0)).div(100));
}

export function multiplyMoney(unit, qty) {
  return toMoney(new Decimal(unit ?? 0).mul(new Decimal(qty ?? 0)));
}

export { Decimal };
