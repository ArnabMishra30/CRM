/**
 * Commission / earnings computation — pure functions, no I/O, no assumed rates.
 *
 * A CommissionRule belongs to a RULE FAMILY (ruleType): SALE prices sale lines,
 * SERVICE prices a verified job's service charge, AMC prices a paid AMC contract,
 * FEEDBACK rewards a qualifying customer rating. Each family uses its own set of
 * optional SELECTION dimensions; a null dimension is a wildcard. A rule MATCHES a
 * context when it is the right family, it is active, the event date is within
 * [effectiveFrom, effectiveTo), and every non-null dimension equals the context's
 * value. Among matches the MOST SPECIFIC (greatest count of non-null dimensions)
 * wins; a tie at the top specificity is AMBIGUOUS and resolved by failing safely
 * (no amount assumed) — the caller records the gap instead of guessing a rate.
 *
 * The amount itself is never hardcoded: `basis` + `rate` come entirely from the
 * operator-configured rule. min/max clamp the result when configured. FEEDBACK
 * additionally gates on `minRating` (checked by the caller, not a selection dim).
 */
import { toMoney, percentOf, Decimal } from '../../lib/money.js';

/** Selection dimensions per rule family. Order is irrelevant; count drives specificity. */
export const DIMS_BY_TYPE = {
  SALE: ['itemKind', 'productModelId', 'sparePartId', 'categoryId', 'technicianId'],
  SERVICE: ['categoryId', 'technicianId'],
  AMC: ['amcPlanId', 'isRenewal', 'technicianId'],
  FEEDBACK: ['technicianId'],
};

function dimsFor(rule) {
  return DIMS_BY_TYPE[rule.ruleType ?? 'SALE'] ?? DIMS_BY_TYPE.SALE;
}

export function ruleSpecificity(rule) {
  return dimsFor(rule).reduce((n, k) => (rule[k] != null ? n + 1 : n), 0);
}

function ruleMatchesCtx(rule, ctx) {
  for (const k of dimsFor(rule)) {
    if (rule[k] != null && rule[k] !== ctx[k]) return false;
  }
  return true;
}

function ruleEffective(rule, now) {
  if (!rule.isActive) return false;
  if (rule.effectiveFrom && new Date(rule.effectiveFrom) > now) return false;
  if (rule.effectiveTo && new Date(rule.effectiveTo) <= now) return false;
  return true;
}

/**
 * Select the applicable rule of a given family for a context.
 * @returns { rule } when exactly one most-specific match exists,
 *          { rule: null, reason: 'NO_RULE' } when nothing matches,
 *          { rule: null, reason: 'AMBIGUOUS', candidates } on an unbroken tie.
 */
export function selectCommissionRule(rules, ctx, now = new Date(), ruleType = 'SALE') {
  const pool = rules.filter((r) => (r.ruleType ?? 'SALE') === ruleType);
  const matches = pool.filter((r) => ruleEffective(r, now) && ruleMatchesCtx(r, ctx));
  if (matches.length === 0) return { rule: null, reason: 'NO_RULE' };
  let best = -1;
  for (const r of matches) best = Math.max(best, ruleSpecificity(r));
  const top = matches.filter((r) => ruleSpecificity(r) === best);
  if (top.length > 1) return { rule: null, reason: 'AMBIGUOUS', candidates: top.map((r) => r.id) };
  return { rule: top[0] };
}

/**
 * Compute an earning amount from a rule and the event's monetary facts.
 * @param facts { sellingAmount (gross/list value), netAmount (post-discount/taxable value), quantity }
 */
export function computeCommissionAmount(rule, facts) {
  const rate = new Decimal(rule.rate ?? 0);
  let amount;
  switch (rule.basis) {
    case 'FIXED_PER_ITEM':
      amount = toMoney(rate.mul(new Decimal(facts.quantity ?? 0)));
      break;
    case 'PERCENT_OF_SELLING':
      amount = percentOf(facts.sellingAmount, rate);
      break;
    case 'PERCENT_OF_NET':
      amount = percentOf(facts.netAmount, rate);
      break;
    default:
      amount = toMoney(0);
  }
  if (rule.minAmount != null && new Decimal(amount).lt(new Decimal(rule.minAmount))) amount = toMoney(rule.minAmount);
  if (rule.maxAmount != null && new Decimal(amount).gt(new Decimal(rule.maxAmount))) amount = toMoney(rule.maxAmount);
  return toMoney(amount);
}

export { DIMS_BY_TYPE as COMMISSION_DIMENSIONS };
