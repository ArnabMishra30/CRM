import { describe, it, expect } from 'vitest';
import { permissionSatisfies, buildAuthContext } from '../../src/modules/rbac/rbac.service.js';

describe('permissionSatisfies — wildcard grammar', () => {
  it('superuser * grants everything', () => {
    const held = new Set(['*']);
    expect(permissionSatisfies(held, 'complaint:verify')).toBe(true);
    expect(permissionSatisfies(held, 'hr:salary:read')).toBe(true);
  });

  it('module wildcard grants all actions in that module only', () => {
    const held = new Set(['complaint:*']);
    expect(permissionSatisfies(held, 'complaint:verify')).toBe(true);
    expect(permissionSatisfies(held, 'customer:read')).toBe(false);
  });

  it('exact permission is honoured', () => {
    const held = new Set(['customer:read']);
    expect(permissionSatisfies(held, 'customer:read')).toBe(true);
    expect(permissionSatisfies(held, 'customer:write')).toBe(false);
  });
});

describe('buildAuthContext — union of roles, permissions and scopes', () => {
  const userRow = {
    id: 'u1',
    email: 'a@b.c',
    fullName: 'A',
    principalType: 'INTERNAL',
    status: 'ACTIVE',
    dealerId: null,
    homeBranchId: 'b1',
    mustResetPwd: false,
    roles: [
      { role: { key: 'support', permissions: [{ permission: { key: 'customer:read', isSensitive: false } }, { permission: { key: 'complaint:write', isSensitive: false } }] } },
      { role: { key: 'approver', permissions: [{ permission: { key: 'claim:approve', isSensitive: true } }] } },
    ],
    scopeGrants: [
      { scopeType: 'BRANCH', branchId: 'b1', dealerId: null, refId: null },
      { scopeType: 'BRANCH', branchId: 'b2', dealerId: null, refId: null },
      { scopeType: 'SELF', branchId: null, dealerId: null, refId: null },
    ],
  };

  it('unions permissions across roles and tracks sensitivity', () => {
    const ctx = buildAuthContext(userRow);
    expect(ctx.permissions.has('customer:read')).toBe(true);
    expect(ctx.permissions.has('complaint:write')).toBe(true);
    expect(ctx.permissions.has('claim:approve')).toBe(true);
    expect(ctx.sensitivePermissions.has('claim:approve')).toBe(true);
    expect(ctx.roleKeys).toEqual(['support', 'approver']);
  });

  it('unions multiple branch scopes and self', () => {
    const ctx = buildAuthContext(userRow);
    expect(ctx.scopes.global).toBe(false);
    expect([...ctx.scopes.branchIds].sort()).toEqual(['b1', 'b2']);
    expect(ctx.scopes.self).toBe(true);
  });

  it('a dealer principal implicitly gains its own dealer scope', () => {
    const dealerRow = { ...userRow, principalType: 'DEALER', dealerId: 'd9', scopeGrants: [] };
    const ctx = buildAuthContext(dealerRow);
    expect(ctx.scopes.dealerIds.has('d9')).toBe(true);
    expect(ctx.scopes.global).toBe(false);
  });
});
