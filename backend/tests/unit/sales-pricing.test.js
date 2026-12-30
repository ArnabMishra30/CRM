/**
 * Unit tests for the sale line pricing engine — focused on the warranty /
 * no-charge line and the discount guard-rails. Pure functions, no DB.
 */
import { describe, it, expect } from 'vitest';
import { computeLine } from '../../src/modules/sales/sales.pricing.js';

const num = (v) => parseFloat(String(v));
// A sellable item with admin-set guard-rails (list ₹1000, floor ₹800, max 15%).
const item = { name: 'Part X', code: 'SP-X', listPrice: 1000, minSellingPrice: 800, maxDiscountPct: 15, gstRatePct: 18 };

describe('computeLine — warranty / no-charge line', () => {
  it('prices a no-charge line to zero, snapshots the list price, and skips the floor guard', () => {
    const r = computeLine({ item, taxConfig: null, input: { quantity: 2, noCharge: true } });
    expect(num(r.unitListPrice)).toBe(1000); // list snapshot kept (shown struck-through)
    expect(num(r.unitOfferPrice)).toBe(0);
    expect(num(r.taxAmount)).toBe(0);
    expect(num(r.lineSubtotal)).toBe(0);
    expect(num(r.lineTotal)).toBe(0);
    expect(r.noCharge).toBe(true);
  });

  it('a normal charged line still enforces the minimum selling price (no override)', () => {
    // 50% off → offer 500 < floor 800 → refused.
    expect(() =>
      computeLine({ item, taxConfig: null, input: { quantity: 1, discountType: 'PERCENT', discountValue: 50 } }),
    ).toThrow(/minimum selling price|exceeds the allowed maximum/i);
  });

  it('charges GST on a normal (exclusive) line', () => {
    const r = computeLine({ item, taxConfig: null, input: { quantity: 1 } });
    expect(num(r.unitOfferPrice)).toBe(1000);
    expect(num(r.taxAmount)).toBe(180); // 18% of 1000
    expect(num(r.lineTotal)).toBe(1180);
  });
});
