import { describe, it, expect } from 'vitest';
import { scoreRule, resolvePayoutRule } from '../../src/modules/claim/claim.service.js';

const dims = {
  complaintTypeId: 'ct1',
  warrantyStatus: 'IN',
  productCategoryId: 'pc1',
  companyCodeId: null,
  locationId: null,
};

describe('scoreRule', () => {
  it('rejects a rule with mismatched warranty status', () => {
    expect(scoreRule({ warrantyStatus: 'OUT' }, dims)).toBeNull();
  });

  it('a fully-wildcard rule matches with score 0', () => {
    expect(scoreRule({ warrantyStatus: 'IN', complaintTypeId: null, productCategoryId: null, companyCodeId: null, locationId: null }, dims)).toBe(0);
  });

  it('a set dimension that mismatches disqualifies the rule', () => {
    expect(scoreRule({ warrantyStatus: 'IN', complaintTypeId: 'OTHER', productCategoryId: null, companyCodeId: null, locationId: null }, dims)).toBeNull();
  });

  it('scores by number of matched specific dimensions', () => {
    expect(scoreRule({ warrantyStatus: 'IN', complaintTypeId: 'ct1', productCategoryId: 'pc1', companyCodeId: null, locationId: null }, dims)).toBe(2);
  });
});

describe('resolvePayoutRule', () => {
  it('returns NO_RULE when nothing matches', () => {
    const matrix = { rules: [{ id: 'r1', warrantyStatus: 'OUT', payoutAmount: 100 }] };
    expect(resolvePayoutRule(matrix, dims).error).toBe('NO_RULE');
  });

  it('picks the most specific matching rule', () => {
    const matrix = {
      rules: [
        { id: 'generic', warrantyStatus: 'IN', complaintTypeId: null, productCategoryId: null, companyCodeId: null, locationId: null, payoutAmount: 100 },
        { id: 'specific', warrantyStatus: 'IN', complaintTypeId: 'ct1', productCategoryId: 'pc1', companyCodeId: null, locationId: null, payoutAmount: 250 },
      ],
    };
    const res = resolvePayoutRule(matrix, dims);
    expect(res.rule.id).toBe('specific');
  });

  it('flags an ambiguous overlap (two rules tie at the top specificity)', () => {
    const matrix = {
      rules: [
        { id: 'a', warrantyStatus: 'IN', complaintTypeId: 'ct1', productCategoryId: null, companyCodeId: null, locationId: null, payoutAmount: 100 },
        { id: 'b', warrantyStatus: 'IN', complaintTypeId: null, productCategoryId: 'pc1', companyCodeId: null, locationId: null, payoutAmount: 120 },
      ],
    };
    const res = resolvePayoutRule(matrix, dims);
    expect(res.error).toBe('AMBIGUOUS');
    expect(res.candidates.sort()).toEqual(['a', 'b']);
  });
});
