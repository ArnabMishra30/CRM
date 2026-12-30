/**
 * In-memory access-token store.
 *
 * SECURITY: the short-lived access token lives ONLY here (a module-level
 * variable, cleared on page reload). It is never written to localStorage,
 * sessionStorage or a JS-readable cookie. The long-lived refresh token is never
 * held in JS at all — it stays in an httpOnly cookie managed by the Next.js auth
 * route handlers. On reload the session is restored by calling the BFF, which
 * reads that cookie server-side.
 */
let accessToken: string | null = null;
const listeners = new Set<(token: string | null) => void>();

export const tokenStore = {
  get(): string | null {
    return accessToken;
  },
  set(token: string | null): void {
    accessToken = token;
    for (const listener of listeners) listener(token);
  },
  clear(): void {
    this.set(null);
  },
  subscribe(listener: (token: string | null) => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
