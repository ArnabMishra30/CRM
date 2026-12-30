/**
 * RBAC data access. The only place that reads roles/permissions/scopes/users
 * for authorization. No business logic here — just queries.
 */
import { prisma } from '../../database/prismaClient.js';

export const rbacRepository = {
  /** Load the fields needed to build an auth context for an active user. */
  findUserForAuth(userId, client = prisma) {
    return client.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: {
        id: true,
        email: true,
        fullName: true,
        principalType: true,
        status: true,
        dealerId: true,
        homeBranchId: true,
        mustResetPwd: true,
        roles: {
          select: {
            role: {
              select: {
                key: true,
                permissions: { select: { permission: { select: { key: true, isSensitive: true } } } },
              },
            },
          },
        },
        scopeGrants: {
          select: { scopeType: true, branchId: true, dealerId: true, refId: true },
        },
      },
    });
  },

  listRoles(client = prisma) {
    return client.role.findMany({
      orderBy: { key: 'asc' },
      include: { permissions: { include: { permission: true } }, _count: { select: { users: true } } },
    });
  },

  findRoleByKey(key, client = prisma) {
    return client.role.findUnique({
      where: { key },
      include: { permissions: { include: { permission: true } } },
    });
  },

  listPermissions(client = prisma) {
    return client.permission.findMany({ orderBy: [{ module: 'asc' }, { action: 'asc' }] });
  },

  findPermissionsByKeys(keys, client = prisma) {
    return client.permission.findMany({ where: { key: { in: keys } } });
  },

  /**
   * User directory for administration. Selects identity + role/scope membership
   * only — never the password hash or any credential material.
   */
  async listUsers({ where, skip, take }, client = prisma) {
    const [rows, total] = await Promise.all([
      client.user.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          email: true,
          fullName: true,
          principalType: true,
          status: true,
          dealerId: true,
          homeBranchId: true,
          mustResetPwd: true,
          createdAt: true,
          roles: { select: { role: { select: { key: true, name: true } } } },
          scopeGrants: { select: { id: true, scopeType: true, branchId: true, dealerId: true, refId: true } },
        },
      }),
      client.user.count({ where }),
    ]);
    return { rows, total };
  },

  /** Lookup by email for uniqueness checks (id only — no credential material). */
  findUserByEmail(email, client = prisma) {
    return client.user.findFirst({ where: { email, deletedAt: null }, select: { id: true } });
  },

  /** Create an internal user account. Returns identity only — never the hash. */
  createUser(data, client = prisma) {
    return client.user.create({
      data,
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        principalType: true,
        status: true,
        homeBranchId: true,
        mustResetPwd: true,
        createdAt: true,
      },
    });
  },
};

export default rbacRepository;
