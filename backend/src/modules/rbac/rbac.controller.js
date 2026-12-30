/**
 * RBAC administration controllers. Every mutation carries the actor's audit
 * context so role/permission/scope changes are themselves audited.
 */
import { rbacService } from './rbac.service.js';
import { sendSuccess, sendCreated, sendNoContent, paginationMeta } from '../../lib/apiResponse.js';
import { auditContextFromRequest } from '../../lib/audit.js';

export const rbacController = {
  async listRoles(_req, res) {
    const roles = await rbacService.listRoles();
    sendSuccess(res, {
      roles: roles.map((r) => ({
        key: r.key,
        name: r.name,
        description: r.description,
        isSystem: r.isSystem,
        isAssignable: r.isAssignable,
        userCount: r._count.users,
        permissions: r.permissions.map((rp) => rp.permission.key),
      })),
    });
  },

  async listPermissions(_req, res) {
    const permissions = await rbacService.listPermissions();
    sendSuccess(res, { permissions });
  },

  async listUsers(req, res) {
    const { rows, total, page, pageSize } = await rbacService.listUsers(req.validatedQuery);
    sendSuccess(res, rows, { meta: paginationMeta({ total, page, pageSize }) });
  },

  async createUser(req, res) {
    const user = await rbacService.createUser(auditContextFromRequest(req), req.body);
    sendCreated(res, user);
  },

  async createRole(req, res) {
    const role = await rbacService.createRole(auditContextFromRequest(req), req.body);
    sendCreated(res, {
      key: role.key,
      name: role.name,
      permissions: role.permissions.map((rp) => rp.permission.key),
    });
  },

  async setRolePermissions(req, res) {
    const role = await rbacService.setRolePermissions(
      auditContextFromRequest(req),
      req.params.roleKey,
      req.body.permissionKeys,
    );
    sendSuccess(res, {
      key: role.key,
      permissions: role.permissions.map((rp) => rp.permission.key),
    });
  },

  async assignRole(req, res) {
    await rbacService.assignRoleToUser(auditContextFromRequest(req), req.params.userId, req.body.roleKey);
    sendSuccess(res, { assigned: true });
  },

  async removeRole(req, res) {
    await rbacService.removeRoleFromUser(auditContextFromRequest(req), req.params.userId, req.params.roleKey);
    sendNoContent(res);
  },

  async grantScope(req, res) {
    const grant = await rbacService.grantScope(auditContextFromRequest(req), req.params.userId, req.body);
    sendCreated(res, { id: grant.id, scopeType: grant.scopeType });
  },

  async revokeScope(req, res) {
    await rbacService.revokeScope(auditContextFromRequest(req), req.params.userId, req.params.scopeGrantId);
    sendNoContent(res);
  },
};

export default rbacController;
