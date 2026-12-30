/**
 * Auth/identity types. The backend is the authority for permissions and scopes;
 * these types describe what the UI receives and uses for *display* decisions.
 */

export type PrincipalType = 'USER' | 'TECHNICIAN' | 'DEALER' | string;

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  status: string;
  principalType: PrincipalType;
  /** Optional fields the backend may include; never includes passwordHash. */
  phone?: string | null;
  branchId?: string | null;
  dealerId?: string | null;
}

/** Record-level scope dimension (see docs/backend/RBAC_AND_SCOPES.md). */
export type ScopeType =
  | 'GLOBAL'
  | 'BRANCH'
  | 'DEALER'
  | 'SELF'
  | 'PRODUCT_DIVISION'
  | (string & {});

/**
 * Resolved scopes as the backend `/auth/me` returns them — the UNION of a user's
 * grants collapsed into flags + id lists (NOT a list of individual grants).
 * Shape matches `authService.me` in the backend (branch/dealer/ref ids are
 * arrays; `global`/`self` are booleans).
 */
export interface SessionScopes {
  global: boolean;
  self: boolean;
  branchIds: string[];
  dealerIds: string[];
  refIds: string[];
}

/** Empty scopes (used as a safe default when none are present). */
export const EMPTY_SCOPES: SessionScopes = {
  global: false,
  self: false,
  branchIds: [],
  dealerIds: [],
  refIds: [],
};

/**
 * The resolved session the frontend holds in memory. The refresh token is NEVER
 * part of this object — it lives only in an httpOnly cookie managed by the
 * Next.js auth route handlers.
 */
export interface Session {
  accessToken: string;
  user: AuthUser;
  roles: string[];
  permissions: string[];
  scopes: SessionScopes;
  mustResetPwd: boolean;
}

/** Public (no access token) view of the session, used by hooks/components. */
export type SessionView = Omit<Session, 'accessToken'>;

/** Which of the three product experiences a signed-in user lands in. */
export type Experience = 'management' | 'support' | 'technician';
