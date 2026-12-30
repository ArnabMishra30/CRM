import { describe, it, expect } from 'vitest';
import { toMoney, sumMoney, percentOf, multiplyMoney } from '../../src/lib/money.js';
import { renderPattern } from '../../src/lib/numbering.js';

describe('money helpers (Decimal, no float error)', () => {
  it('rounds to 2 dp half-up', () => {
    expect(toMoney('10.005').toFixed(2)).toBe('10.01');
  });

  it('sums without float drift', () => {
    // 0.1 + 0.2 === 0.30 as a Decimal (no binary-float 0.30000000000000004).
    expect(sumMoney(['0.1', '0.2']).toFixed(2)).toBe('0.30');
  });

  it('percentOf computes a tax amount', () => {
    expect(percentOf('1000', '9').toFixed(2)).toBe('90.00');
  });

  it('multiplyMoney computes a line total', () => {
    expect(multiplyMoney('199.99', 3).toFixed(2)).toBe('599.97');
  });
});

describe('numbering renderPattern', () => {
  const now = new Date(Date.UTC(2026, 2, 7)); // 2026-03-07
  it('expands prefix + zero-padded sequence', () => {
    expect(renderPattern('{prefix}{seq:6}', { prefix: 'CUST', seq: '42', now })).toBe('CUST000042');
  });
  it('expands date tokens', () => {
    expect(renderPattern('{prefix}{yy}{mm}{seq:4}', { prefix: 'CMP', seq: '1', now })).toBe('CMP26030001');
  });
  it('supports raw {seq}', () => {
    expect(renderPattern('{prefix}-{seq}', { prefix: 'X', seq: '7', now })).toBe('X-7');
  });
});
