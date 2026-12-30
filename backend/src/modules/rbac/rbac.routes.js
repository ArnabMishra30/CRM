/**
 * RBAC admin routes. All require the relevant `rbac:*` permission. Reads need
 * rbac:read; mutations need rbac:manage. These permissions are themselves data
 * (seeded), so an operator can delegate RBAC administration to any role.
 */
import { Router } from 'express';
import { rbacController } from './rbac.controller.js';
import {
  createUserSchema,
  createRoleSchema,
  setRolePermissionsSchema,
  assignRoleSchema,
  removeRoleSchema,
  grantScopeSchema,
  revokeScopeSchema,
  listUsersSchema,
} from './rbac.validators.js';
import { validate } from '../../middlewares/validate.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { requirePermission } from '../../middlewares/authorize.js';
import { asyncHandler } from '../../lib/asyncHandler.js';

export const rbacRouter = Router();

rbacRouter.use(authenticate);

rbacRouter.get('/roles', requirePermission('rbac:read'), asyncHandler(rbacController.listRoles));
rbacRouter.get('/permissions', requirePermission('rbac:read'), asyncHandler(rbacController.listPermissions));
rbacRouter.get('/users', requirePermission('rbac:read'), validate(listUsersSchema), asyncHandler(rbacController.listUsers));

rbacRouter.post('/users', requirePermission('rbac:manage'), validate(createUserSchema), asyncHandler(rbacController.createUser));

rbacRouter.post('/roles', requirePermission('rbac:manage'), validate(createRoleSchema), asyncHandler(rbacController.createRole));
rbacRouter.put(
  '/roles/:roleKey/permissions',
  requirePermission('rbac:manage'),
  validate(setRolePermissionsSchema),
  asyncHandler(rbacController.setRolePermissions),
);

rbacRouter.post('/users/:userId/roles', requirePermission('rbac:manage'), validate(assignRoleSchema), asyncHandler(rbacController.assignRole));
rbacRouter.delete('/users/:userId/roles/:roleKey', requirePermission('rbac:manage'), validate(removeRoleSchema), asyncHandler(rbacController.removeRole));

rbacRouter.post('/users/:userId/scopes', requirePermission('rbac:manage'), validate(grantScopeSchema), asyncHandler(rbacController.grantScope));
rbacRouter.delete('/users/:userId/scopes/:scopeGrantId', requirePermission('rbac:manage'), validate(revokeScopeSchema), asyncHandler(rbacController.revokeScope));

export default rbacRouter;
