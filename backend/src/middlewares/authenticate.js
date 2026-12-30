/**
 * Authentication: verify the Bearer access token and attach a fresh auth
 * context to req.user.
 *
 * The context (roles, permissions, scopes) is loaded from the database on every
 * request rather than trusted from the token body, so a revoked role, removed
 * scope, or locked account takes effect immediately — the token only proves
 * identity, never authority. The token stays small and carries no permissions.
 */
import { verifyAccessToken } from '../lib/jwt.js';
import { rbacService } from '../modules/rbac/rbac.service.js';
import { UnauthenticatedError, ErrorCodes } from '../lib/errors.js';
import { asyncHandler } from '../lib/asyncHandler.js';

function extractToken(req) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) return header.slice(7).trim();
  return null;
}

export const authenticate = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req);
  if (!token) throw new UnauthenticatedError('Missing bearer token');

  const payload = verifyAccessToken(token); // throws UnauthenticatedError on failure
  const user = await rbacService.getAuthContext(payload.sub);

  if (!user) throw new UnauthenticatedError('User no longer exists', ErrorCodes.TOKEN_INVALID);
  if (user.status === 'LOCKED') throw new UnauthenticatedError('Account is locked', ErrorCodes.ACCOUNT_LOCKED);
  if (user.status !== 'ACTIVE') throw new UnauthenticatedError('Account is not active', ErrorCodes.ACCOUNT_INACTIVE);

  req.user = user;
  req.auth = { tokenId: payload.jti ?? null, sessionId: payload.sid ?? null };
  next();
});

/**
 * Optional auth: attach req.user if a valid token is present, otherwise proceed
 * anonymously. For endpoints that behave differently when signed in but do not
 * require it.
 */
export const optionalAuthenticate = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req);
  if (!token) return next();
  try {
    const payload = verifyAccessToken(token);
    const user = await rbacService.getAuthContext(payload.sub);
    if (user && user.status === 'ACTIVE') req.user = user;
  } catch {
    /* ignore — treat as anonymous */
  }
  next();
});
