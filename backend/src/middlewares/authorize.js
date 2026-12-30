/**
 * Authorization: permission gates.
 *
 * These guard the ACTION (does the user hold the permission?). Record-level
 * SCOPE (is THIS row in the user's branch/dealer/self?) is enforced in the
 * service/repository layer via lib/scope.js, because it depends on the specific
 * record being read or written. Both layers must pass.
 *
 * Permission keys follow `module:action` with wildcard support (`*`, `module:*`)
 * resolved by permissionSatisfies. Denials are thrown as ForbiddenError and
 * surfaced through the standard error envelope; the HTTP logger records them.
 */
import { permissionSatisfies } from '../modules/rbac/rbac.service.js';
import { ForbiddenError, UnauthenticatedError, ErrorCodes } from '../lib/errors.js';

function ensureAuthed(req) {
  if (!req.user) throw new UnauthenticatedError('Authentication required');
}

/** Require EVERY listed permission. */
export function requirePermissions(...required) {
  return function guard(req, _res, next) {
    ensureAuthed(req);
    const missing = required.filter((key) => !permissionSatisfies(req.user.permissions, key));
    if (missing.length) {
      return next(
        new ForbiddenError(`Missing required permission(s): ${missing.join(', ')}`, ErrorCodes.FORBIDDEN, {
          required,
          missing,
        }),
      );
    }
    next();
  };
}

/** Require AT LEAST ONE of the listed permissions. */
export function requireAnyPermission(...required) {
  return function guard(req, _res, next) {
    ensureAuthed(req);
    const ok = required.some((key) => permissionSatisfies(req.user.permissions, key));
    if (!ok) {
      return next(
        new ForbiddenError(`Requires one of: ${required.join(', ')}`, ErrorCodes.FORBIDDEN, { required }),
      );
    }
    next();
  };
}

/** Convenience single-permission gate. */
export function requirePermission(key) {
  return requirePermissions(key);
}
