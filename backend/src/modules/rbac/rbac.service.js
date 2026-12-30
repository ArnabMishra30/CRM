/**
 * RBAC service: builds the per-request auth context and provides the
 * (configurable) administration of roles, permissions and scope grants.
 *
 * Roles and permissions are DATA, not hardcoded branching. The app asks
 * "does this user hold permission X / is this record in scope?" — it never
 * checks `if (role === 'admin')`. Seed role templates (Admin, Manager, Support,
 * Dealer, Technician) are starting points an operator can edit; see
 * src/scripts/seed.js.
 */
import { prisma } from '../../database/prismaClient.js';
import { rbacRepository } from './rbac.repository.js';
import { writeAudit } from '../../lib/audit.js';
import { resolvePaging } from '../../lib/pagination.js';
import { NotFoundError, ConflictError, ValidationError, ForbiddenError, ErrorCodes } from '../../lib/errors.js';
import { hashPassword, describePasswordWeakness } from '../../lib/password.js';
import { config } from '../../config/index.js';

/** Wildcard grammar: "*" = everything; "module:*" = all actions in a module. */
export function permissionSatisfies(held, required) {
  if (held.has('*')) return true;
  if (held.has(required)) return true;
  const [mod] = required.split(':');
  return held.has(`${mod}:*`);
}

/**
 * Turn a user row (rbacRepository.findUserForAuth) into the immutable context
 * attached to req.user. Unions permissions and scopes across all roles/grants.
 */
export function buildAuthContext(userRow) {
  const permissions = new Set();
  const sensitivePermissions = new Set();
  const roleKeys = [];

  for (const ur of userRow.roles) {
    roleKeys.push(ur.role.key);
    for (const rp of ur.role.permissions) {
      permissions.add(rp.permission.key);
      if (rp.permission.isSensitive) sensitivePermissions.add(rp.permission.key);
    }
  }

  const scopes = {
    global: false,
    self: false,
    branchIds: new Set(),
    dealerIds: new Set(),
    refIds: new Set(),
  };

  for (const g of userRow.scopeGrants) {
    switch (g.scopeType) {
      case 'GLOBAL':
        scopes.global = true;
        break;
      case 'SELF':
        scopes.self = true;
        break;
      case 'BRANCH':
        if (g.branchId) scopes.branchIds.add(g.branchId);
        break;
      case 'DEALER':
        if (g.dealerId) scopes.dealerIds.add(g.dealerId);
        break;
      case 'PRODUCT_DIVISION':
        if (g.refId) scopes.refIds.add(g.refId);
        break;
      default:
        break;
    }
  }

  // A dealer principal always implicitly sees its own dealer's records even if a
  // DEALER scope grant was not added explicitly, and a user with a home branch
  // keeps SELF semantics anchored. These are additive, never widening to global.
  if (userRow.principalType === 'DEALER' && userRow.dealerId) {
    scopes.dealerIds.add(userRow.dealerId);
  }

  return Object.freeze({
    id: userRow.id,
    email: userRow.email,
    fullName: userRow.fullName,
    principalType: userRow.principalType,
    status: userRow.status,
    dealerId: userRow.dealerId,
    homeBranchId: userRow.homeBranchId,
    mustResetPwd: userRow.mustResetPwd,
    roleKeys,
    primaryRoleKey: roleKeys[0] ?? null,
    permissions,
    sensitivePermissions,
    scopes,
  });
}

export const rbacService = {
  async getAuthContext(userId, client = prisma) {
    const row = await rbacRepository.findUserForAuth(userId, client);
    return row ? buildAuthContext(row) : null;
  },

  listRoles() {
    return rbacRepository.listRoles();
  },

  listPermissions() {
    return rbacRepository.listPermissions();
  },

  /** User directory with role/scope membership (no credential material). */
  async listUsers(query) {
    const paging = resolvePaging(query, ['createdAt', 'email', 'fullName'], 'createdAt');
    const where = { deletedAt: null };
    if (query.status) where.status = query.status;
    if (query.roleKey) where.roles = { some: { role: { key: query.roleKey } } };
    if (query.search) {
      where.OR = [
        { email: { contains: query.search, mode: 'insensitive' } },
        { fullName: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    const { rows, total } = await rbacRepository.listUsers({ where, skip: paging.skip, take: paging.take });
    return {
      rows: rows.map((u) => ({
        id: u.id,
        email: u.email,
        fullName: u.fullName,
        principalType: u.principalType,
        status: u.status,
        dealerId: u.dealerId,
        homeBranchId: u.homeBranchId,
        mustResetPwd: u.mustResetPwd,
        createdAt: u.createdAt,
        roles: u.roles.map((r) => ({ key: r.role.key, name: r.role.name })),
        scopes: u.scopeGrants,
      })),
      total,
      page: paging.page,
      pageSize: paging.pageSize,
    };
  },

  /**
   * Create an internal user account with an admin-set temporary password.
   *
   * The account is created ACTIVE (so the user can log in immediately) but
   * flagged `mustResetPwd` by default, forcing a password change on first login.
   * Optional role keys are assigned atomically. The plaintext password is never
   * logged or written to the audit trail — only identity + role keys are.
   */
  async createUser(actor, { email, fullName, phone, temporaryPassword, roleKeys = [], homeBranchId, mustResetPwd = true, scopes = [] }) {
    const weakness = describePasswordWeakness(temporaryPassword, config.password.minLength);
    if (weakness.length) throw new ValidationError('Temporary password is too weak', { temporaryPassword: weakness });

    for (const scope of scopes) validateScopeShape(scope);

    const existing = await rbacRepository.findUserByEmail(email);
    if (existing) throw new ConflictError(`A user with email "${email}" already exists`);

    let roles = [];
    if (roleKeys.length) {
      roles = await prisma.role.findMany({
        where: { key: { in: roleKeys } },
        select: { id: true, key: true, isAssignable: true },
      });
      const missing = roleKeys.filter((k) => !roles.some((r) => r.key === k));
      if (missing.length) throw new ValidationError('Unknown role keys', { missing });
      const notAssignable = roles.filter((r) => !r.isAssignable).map((r) => r.key);
      if (notAssignable.length) {
        throw new ForbiddenError(`These roles cannot be assigned: ${notAssignable.join(', ')}`, ErrorCodes.FORBIDDEN);
      }
    }

    if (homeBranchId) {
      const branch = await prisma.branch.findUnique({ where: { id: homeBranchId }, select: { id: true } });
      if (!branch) throw new ValidationError('Unknown homeBranchId', { homeBranchId });
    }

    const passwordHash = await hashPassword(temporaryPassword);

    return prisma.$transaction(async (tx) => {
      const user = await rbacRepository.createUser(
        {
          email,
          fullName,
          phone: phone ?? null,
          passwordHash,
          principalType: 'INTERNAL',
          status: 'ACTIVE',
          mustResetPwd,
          homeBranchId: homeBranchId ?? null,
        },
        tx,
      );
      for (const role of roles) {
        await tx.userRole.create({ data: { userId: user.id, roleId: role.id, assignedBy: actor.actorUserId ?? null } });
      }
      for (const scope of scopes) {
        await tx.scopeGrant.create({
          data: {
            userId: user.id,
            scopeType: scope.scopeType,
            branchId: scope.branchId ?? null,
            dealerId: scope.dealerId ?? null,
            refId: scope.refId ?? null,
          },
        });
      }
      await writeAudit(tx, {
        ...actor,
        action: 'rbac.user.create',
        module: 'rbac',
        entityType: 'User',
        entityId: user.id,
        // Never record the password (even hashed) in the audit trail.
        afterData: { email, fullName, roleKeys, mustResetPwd, scopes: scopes.map((s) => s.scopeType) },
      });
      return { ...user, roles: roles.map((r) => r.key) };
    });
  },

  async createRole(actor, { key, name, description, permissionKeys = [], isAssignable = true }) {
    const existing = await prisma.role.findUnique({ where: { key } });
    if (existing) throw new ConflictError(`Role "${key}" already exists`);

    const perms = await rbacRepository.findPermissionsByKeys(permissionKeys);
    const missing = permissionKeys.filter((k) => !perms.some((p) => p.key === k));
    if (missing.length) throw new ValidationError('Unknown permission keys', { missing });

    return prisma.$transaction(async (tx) => {
      const role = await tx.role.create({
        data: {
          key,
          name,
          description,
          isAssignable,
          permissions: { create: perms.map((p) => ({ permissionId: p.id })) },
        },
        include: { permissions: { include: { permission: true } } },
      });
      await writeAudit(tx, {
        ...actor,
        action: 'rbac.role.create',
        module: 'rbac',
        entityType: 'Role',
        entityId: role.id,
        afterData: { key, name, permissionKeys },
      });
      return role;
    });
  },

  async setRolePermissions(actor, roleKey, permissionKeys) {
    const role = await rbacRepository.findRoleByKey(roleKey);
    if (!role) throw new NotFoundError('Role');

    const perms = await rbacRepository.findPermissionsByKeys(permissionKeys);
    const missing = permissionKeys.filter((k) => !perms.some((p) => p.key === k));
    if (missing.length) throw new ValidationError('Unknown permission keys', { missing });

    return prisma.$transaction(async (tx) => {
      const before = role.permissions.map((rp) => rp.permission.key);
      await tx.rolePermission.deleteMany({ where: { roleId: role.id } });
      await tx.rolePermission.createMany({
        data: perms.map((p) => ({ roleId: role.id, permissionId: p.id })),
        skipDuplicates: true,
      });
      await writeAudit(tx, {
        ...actor,
        action: 'rbac.role.permissions.set',
        module: 'rbac',
        entityType: 'Role',
        entityId: role.id,
        beforeData: { permissionKeys: before },
        afterData: { permissionKeys },
      });
      return tx.role.findUnique({
        where: { id: role.id },
        include: { permissions: { include: { permission: true } } },
      });
    });
  },

  async assignRoleToUser(actor, userId, roleKey) {
    const [user, role] = await Promise.all([
      prisma.user.findFirst({ where: { id: userId, deletedAt: null }, select: { id: true } }),
      prisma.role.findUnique({ where: { key: roleKey }, select: { id: true, isAssignable: true } }),
    ]);
    if (!user) throw new NotFoundError('User');
    if (!role) throw new NotFoundError('Role');
    if (!role.isAssignable) throw new ForbiddenError('This role cannot be assigned', ErrorCodes.FORBIDDEN);

    return prisma.$transaction(async (tx) => {
      await tx.userRole.upsert({
        where: { userId_roleId: { userId, roleId: role.id } },
        create: { userId, roleId: role.id, assignedBy: actor.actorUserId ?? null },
        update: {},
      });
      await writeAudit(tx, {
        ...actor,
        action: 'rbac.user.role.assign',
        module: 'rbac',
        entityType: 'User',
        entityId: userId,
        afterData: { roleKey },
      });
    });
  },

  async removeRoleFromUser(actor, userId, roleKey) {
    const role = await prisma.role.findUnique({ where: { key: roleKey }, select: { id: true } });
    if (!role) throw new NotFoundError('Role');
    return prisma.$transaction(async (tx) => {
      await tx.userRole.deleteMany({ where: { userId, roleId: role.id } });
      await writeAudit(tx, {
        ...actor,
        action: 'rbac.user.role.remove',
        module: 'rbac',
        entityType: 'User',
        entityId: userId,
        beforeData: { roleKey },
      });
    });
  },

  async grantScope(actor, userId, { scopeType, branchId, dealerId, refId }) {
    validateScopeShape({ scopeType, branchId, dealerId, refId });
    const user = await prisma.user.findFirst({ where: { id: userId, deletedAt: null }, select: { id: true } });
    if (!user) throw new NotFoundError('User');

    // A scope grant's dimension columns (branchId/dealerId/refId) are nullable,
    // so the grant CANNOT be addressed by a compound-unique upsert: Prisma
    // rejects null members of a compound-unique selector, and PostgreSQL treats
    // NULLs as distinct so the plain @@unique never matches a null tuple anyway.
    // Look it up with null-aware equality, then create if absent. Uniqueness
    // across null tuples is enforced by the scope_grants_dims_uq COALESCE index
    // (migration 0002), mirroring the §8 pattern used for payout_rule_dims_uq;
    // a rare concurrent create surfaces as a CONFLICT via the error handler.
    const dims = {
      userId,
      scopeType,
      branchId: branchId ?? null,
      dealerId: dealerId ?? null,
      refId: refId ?? null,
    };
    return prisma.$transaction(async (tx) => {
      const grant =
        (await tx.scopeGrant.findFirst({ where: dims })) ??
        (await tx.scopeGrant.create({ data: dims }));
      await writeAudit(tx, {
        ...actor,
        action: 'rbac.user.scope.grant',
        module: 'rbac',
        entityType: 'User',
        entityId: userId,
        afterData: { scopeType, branchId, dealerId, refId },
      });
      return grant;
    });
  },

  async revokeScope(actor, userId, scopeGrantId) {
    const grant = await prisma.scopeGrant.findFirst({ where: { id: scopeGrantId, userId } });
    if (!grant) throw new NotFoundError('Scope grant');
    return prisma.$transaction(async (tx) => {
      await tx.scopeGrant.delete({ where: { id: scopeGrantId } });
      await writeAudit(tx, {
        ...actor,
        action: 'rbac.user.scope.revoke',
        module: 'rbac',
        entityType: 'User',
        entityId: userId,
        beforeData: { scopeType: grant.scopeType, branchId: grant.branchId, dealerId: grant.dealerId },
      });
    });
  },

};

function validateScopeShape({ scopeType, branchId, dealerId, refId }) {
  const problems = [];
  if (scopeType === 'BRANCH' && !branchId) problems.push('BRANCH scope requires branchId');
  if (scopeType === 'DEALER' && !dealerId) problems.push('DEALER scope requires dealerId');
  if (scopeType === 'PRODUCT_DIVISION' && !refId) problems.push('PRODUCT_DIVISION scope requires refId');
  if (scopeType === 'GLOBAL' && (branchId || dealerId || refId))
    problems.push('GLOBAL scope must not set branch/dealer/ref');
  if (problems.length) throw new ValidationError('Invalid scope grant', { problems });
}

export default rbacService;
