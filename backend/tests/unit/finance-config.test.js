/**
 * Unit tests for the SSI payout-matrix ambiguity detector used to gate matrix
 * activation (fail-safe: refuse to activate an ambiguous matrix).
 *
 * Pure function — no database required.
 */
import { describe, it, expect } from 'vitest';
import { findAmbiguousRulePairs } from '../../src/modules/finance-config/financeConfig.service.js';

const rule = (id, over = {}) => ({
  id,
  warrantyStatus: 'IN',
  complaintTypeId: null,
  productCategoryId: null,
  companyCodeId: null,
  locationId: null,
  ...over,
});

describe('findAmbiguousRulePairs', () => {
  it('returns [] for an empty matrix', () => {
    expect(findAmbiguousRulePairs([])).toEqual([]);
  });

  it('accepts rules that differ by a set dimension (not co-matchable)', () => {
    const rules = [
      rule('a', { complaintTypeId: 'ct1' }),
      rule('b', { complaintTypeId: 'ct2' }),
    ];
    expect(findAmbiguousRulePairs(rules)).toEqual([]);
  });

  it('accepts rules in different warranty groups', () => {
    const rules = [
      rule('a', { warrantyStatus: 'IN' }),
      rule('b', { warrantyStatus: 'OUT' }),
    ];
    expect(findAmbiguousRulePairs(rules)).toEqual([]);
  });

  it('flags two equally-specific rules that can both match the same input', () => {
    // Both specificity 1 on different dimensions, co-matchable -> ambiguous.
    const rules = [
      rule('a', { complaintTypeId: 'ct1' }),
      rule('b', { productCategoryId: 'pc1' }),
    ];
    const conflicts = findAmbiguousRulePairs(rules);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0]).toMatchObject({ ruleA: 'a', ruleB: 'b', warrantyStatus: 'IN', specificity: 1 });
  });

  it('flags two identical wildcard rules (specificity 0)', () => {
    const conflicts = findAmbiguousRulePairs([rule('a'), rule('b')]);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].specificity).toBe(0);
  });

  it('does NOT flag when a more-specific rule dominates the tie region', () => {
    // a (ct1) and b (pc1) tie at specificity 1 over region {ct1,pc1}; c (ct1+pc1)
    // is more specific and covers that region, so the resolver would pick c.
    const rules = [
      rule('a', { complaintTypeId: 'ct1' }),
      rule('b', { productCategoryId: 'pc1' }),
      rule('c', { complaintTypeId: 'ct1', productCategoryId: 'pc1' }),
    ];
    expect(findAmbiguousRulePairs(rules)).toEqual([]);
  });

  it('mirrors the demo matrix (distinct complaint types) as safe', () => {
    const rules = [
      rule('breakdown', { complaintTypeId: 'ct-breakdown' }),
      rule('service', { complaintTypeId: 'ct-sr' }),
      rule('install', { complaintTypeId: 'ct-install' }),
    ];
    expect(findAmbiguousRulePairs(rules)).toEqual([]);
  });
});
