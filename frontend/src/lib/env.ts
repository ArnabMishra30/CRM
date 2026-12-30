/**
 * Environment access. Public (NEXT_PUBLIC_*) values are inlined at build time
 * and safe in the browser. Server-only values are read lazily and must never be
 * imported into a client component.
 */

/** Browser-safe API base URL, e.g. http://localhost:4000/api/v1 */
export const PUBLIC_API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, '') || 'http://localhost:4000/api/v1';

export const API_TIMEOUT_MS = Number(process.env.NEXT_PUBLIC_API_TIMEOUT_MS) || 20_000;

/** Server-only: base URL the BFF route handlers use to reach the backend. */
export function serverApiBaseUrl(): string {
  const url = process.env.API_BASE_URL || process.env.NEXT_PUBLIC_API_BASE_URL;
  return (url || 'http://localhost:4000/api/v1').replace(/\/+$/, '');
}

/** Server-only: httpOnly session cookie name. */
export function sessionCookieName(): string {
  return process.env.SESSION_COOKIE_NAME || 'soms_session';
}

/**
 * Server-only: whether to mark the session cookie Secure (HTTPS deployments).
 *
 * An explicit SESSION_COOKIE_SECURE wins in both directions:
 *   - 'true'  → always Secure (force on, e.g. behind an HTTPS-terminating proxy
 *               that NODE_ENV cannot detect).
 *   - 'false' → never Secure  (force off, required for a local production-mode
 *               run served over plain http://localhost — a Secure cookie is
 *               silently dropped by the browser over HTTP, which logs the user
 *               out on every reload).
 * With no explicit value, default to Secure in production and open in dev.
 */
export function sessionCookieSecure(): boolean {
  const explicit = process.env.SESSION_COOKIE_SECURE;
  if (explicit === 'true') return true;
  if (explicit === 'false') return false;
  return process.env.NODE_ENV === 'production';
}
