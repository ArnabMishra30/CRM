import type { Session, SessionView } from '@/types/auth';
import { ApiError } from '@/lib/api-error';
import { tokenStore } from '@/lib/token-store';
import { api } from '@/lib/api-client';

/**
 * Auth operations go through the same-origin Next.js BFF routes (`/api/auth/*`),
 * NOT directly to the backend. The BFF keeps the rotating refresh token in an
 * httpOnly cookie and returns only a short-lived access token + identity to JS.
 */

/** Shape returned by the BFF auth routes on success. */
interface BffSession {
  accessToken: string;
  user: Session['user'];
  roles: string[];
  permissions: string[];
  scopes: Session['scopes'];
  mustResetPwd: boolean;
}

async function parseBff(res: Response): Promise<BffSession> {
  const json = await res.json().catch(() => null);
  if (!res.ok || !json || !json.accessToken) {
    const err = (json && json.error) || {};
    throw new ApiError({
      code: err.code || 'UNAUTHENTICATED',
      message: err.message || 'Authentication failed.',
      status: res.status,
      details: err.details,
    });
  }
  return json as BffSession;
}

/** Shared in-flight session-restore promise (single-flight — see restore()). */
let restoreInFlight: Promise<SessionView | null> | null = null;

function toView(s: BffSession): SessionView {
  return {
    user: s.user,
    roles: s.roles,
    permissions: s.permissions,
    scopes: s.scopes,
    mustResetPwd: s.mustResetPwd,
  };
}

export const authService = {
  async login(email: string, password: string): Promise<SessionView> {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const session = await parseBff(res);
    tokenStore.set(session.accessToken);
    return toView(session);
  },

  /**
   * Restore a session on app load using the httpOnly refresh cookie.
   *
   * SINGLE-FLIGHT: the `/api/auth/session` route rotates the refresh token on
   * the backend on every call. React Strict Mode (dev) double-invokes the mount
   * effect, and real apps can trigger restore from more than one place at once;
   * without deduping, two concurrent calls present the SAME cookie token, the
   * backend rotates on the first and flags the second as token reuse, and the
   * whole refresh-token family is revoked — logging the user straight back out
   * on every refresh. Caching the in-flight promise collapses concurrent callers
   * onto a single network round-trip, so the token rotates exactly once.
   */
  restore(): Promise<SessionView | null> {
    if (restoreInFlight) return restoreInFlight;
    restoreInFlight = (async () => {
      try {
        const res = await fetch('/api/auth/session', {
          method: 'GET',
          credentials: 'include',
          headers: { Accept: 'application/json' },
        });
        if (res.status === 401) {
          tokenStore.clear();
          return null;
        }
        const session = await parseBff(res);
        tokenStore.set(session.accessToken);
        return toView(session);
      } catch {
        tokenStore.clear();
        return null;
      } finally {
        restoreInFlight = null;
      }
    })();
    return restoreInFlight;
  },

  /**
   * Change the current user's password. Authenticated call straight to the API
   * (Bearer access token) — it does not touch the refresh cookie. The backend
   * clears `mustResetPwd` and revokes all sessions, so the caller should log out
   * and sign in again with the new password afterwards.
   */
  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    await api.post('/auth/change-password', { currentPassword, newPassword });
  },

  async logout(): Promise<void> {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    } catch {
      // Best-effort: even if the network call fails we still clear locally.
    } finally {
      tokenStore.clear();
    }
  },
};
