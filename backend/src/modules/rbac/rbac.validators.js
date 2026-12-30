import { z } from 'zod';
import { paginationQuerySchema } from '../../lib/pagination.js';

const roleKey = z.string().regex(/^[a-z][a-z0-9_]*$/, 'lowercase letters, digits, underscore');
const permissionKey = z.string().regex(/^[a-z][a-z0-9_]*(:[a-z0-9_*]+)+$/, 'module:action');

export const createUserSchema = {
  body: z.object({
    email: z.string().email().max(200).toLowerCase(),
    fullName: z.string().min(1).max(160),
    phone: z.string().max(40).optional(),
    // Admin-set temporary password. Strength is enforced in the service against
    // the configured minimum length; the account is flagged mustResetPwd so the
    // user must choose their own password on first login.
    temporaryPassword: z.string().min(1).max(200),
    roleKeys: z.array(roleKey).optional().default([]),
    homeBranchId: z.string().optional(),
    mustResetPwd: z.boolean().optional().default(true),
    // Optional data-scope grants created atomically with the account, e.g. a
    // technician needs { scopeType: 'SELF' } to see their own assigned work.
    scopes: z
      .array(
        z.object({
          scopeType: z.enum(['GLOBAL', 'BRANCH', 'DEALER', 'SELF', 'PRODUCT_DIVISION']),
          branchId: z.string().optional(),
          dealerId: z.string().optional(),
          refId: z.string().optional(),
        }),
      )
      .optional()
      .default([]),
  }),
};

export const createRoleSchema = {
  body: z.object({
    key: roleKey,
    name: z.string().min(1).max(120),
    description: z.string().max(500).optional(),
    isAssignable: z.boolean().optional(),
    permissionKeys: z.array(permissionKey).default([]),
  }),
};

export const setRolePermissionsSchema = {
  params: z.object({ roleKey }),
  body: z.object({ permissionKeys: z.array(permissionKey) }),
};

export const assignRoleSchema = {
  params: z.object({ userId: z.string().min(1) }),
  body: z.object({ roleKey }),
};

export const removeRoleSchema = {
  params: z.object({ userId: z.string().min(1), roleKey }),
};

export const grantScopeSchema = {
  params: z.object({ userId: z.string().min(1) }),
  body: z.object({
    scopeType: z.enum(['GLOBAL', 'BRANCH', 'DEALER', 'SELF', 'PRODUCT_DIVISION']),
    branchId: z.string().optional(),
    dealerId: z.string().optional(),
    refId: z.string().optional(),
  }),
};

export const revokeScopeSchema = {
  params: z.object({ userId: z.string().min(1), scopeGrantId: z.string().min(1) }),
};

export const listUsersSchema = {
  query: paginationQuerySchema.extend({
    status: z.enum(['ACTIVE', 'INACTIVE', 'LOCKED', 'PENDING']).optional(),
    roleKey: z.string().max(60).optional(),
    search: z.string().max(120).optional(),
  }),
};
