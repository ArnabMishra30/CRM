import { describe, it, expect } from 'vitest';
import { buildScopeWhere, assertInScope, isGlobal } from '../../src/lib/scope.js';

function user(scopes) {
  return { id: 'u1', scopes: { global: false, self: false, branchIds: new Set(), dealerIds: new Set(), refIds: new Set(), ...scopes } };
}

const MAPPING = { branchField: 'branchId', dealerField: 'dealerId', selfWhere: (u) => ({ createdByUserId: u.id }) };

describe('buildScopeWhere', () => {
  it('global returns no restriction', () => {
    const u = user({ global: true });
    expect(isGlobal(u)).toBe(true);
    expect(buildScopeWhere(u, MAPPING)).toEqual({});
  });

  it('branch + dealer + self union into an OR', () => {
    const u = user({ branchIds: new Set(['b1']), dealerIds: new Set(['d1']), self: true });
    const where = buildScopeWhere(u, MAPPING);
    expect(where.OR).toBeTruthy();
    expect(where.OR).toContainEqual({ branchId: { in: ['b1'] } });
    expect(where.OR).toContainEqual({ dealerId: { in: ['d1'] } });
    expect(where.OR).toContainEqual({ createdByUserId: 'u1' });
  });

  it('a single scope collapses to a single clause (no OR wrapper)', () => {
    const u = user({ branchIds: new Set(['b1']) });
    expect(buildScopeWhere(u, MAPPING)).toEqual({ branchId: { in: ['b1'] } });
  });

  it('no applicable scope yields a never-match guard', () => {
    const u = user({});
    const where = buildScopeWhere(u, MAPPING);
    expect(where.id).toBe('__scope_denies_all__');
  });
});

describe('assertInScope', () => {
  it('passes for a record in a granted branch', () => {
    const u = user({ branchIds: new Set(['b1']) });
    expect(() => assertInScope(u, { branchId: 'b1' })).not.toThrow();
  });

  it('throws OUT_OF_SCOPE for a record outside scope', () => {
    const u = user({ branchIds: new Set(['b1']) });
    expect(() => assertInScope(u, { branchId: 'b2' })).toThrow();
  });

  it('self scope matches an owned record', () => {
    const u = user({ self: true });
    expect(() => assertInScope(u, { isSelf: true })).not.toThrow();
    expect(() => assertInScope(u, { isSelf: false })).toThrow();
  });

  it('global bypasses all record checks', () => {
    const u = user({ global: true });
    expect(() => assertInScope(u, { branchId: 'anything' })).not.toThrow();
  });
});
