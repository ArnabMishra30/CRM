/**
 * Client-side permission matching. This mirrors the backend's permission grammar
 * (`module:action`, with `module:*` and `*` wildcards; a user's permissions are
 * the UNION across roles) so the UI can hide/disable what the user can't do.
 *
 * SECURITY: this is for display only. "Hiding a frontend menu is not security."
 * The backend authorizes every request regardless of what the UI shows.
 */

/** Does the granted permission satisfy the required `module:action`? */
export function permissionSatisfies(granted: string, required: string): boolean {
  if (granted === '*') return true;
  if (granted === required) return true;
  const colon = granted.indexOf(':');
  if (colon > 0 && granted.slice(colon + 1) === '*') {
    const mod = granted.slice(0, colon);
    return required === mod || required.startsWith(mod + ':');
  }
  return false;
}

export function hasPermission(permissions: readonly string[], required: string): boolean {
  return permissions.some((p) => permissionSatisfies(p, required));
}

export function hasAnyPermission(permissions: readonly string[], required: readonly string[]): boolean {
  if (required.length === 0) return true;
  return required.some((r) => hasPermission(permissions, r));
}

export function hasAllPermissions(permissions: readonly string[], required: readonly string[]): boolean {
  return required.every((r) => hasPermission(permissions, r));
}
