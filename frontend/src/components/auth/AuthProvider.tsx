'use client';

import { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { SessionView } from '@/types/auth';
import { authService } from '@/services/auth.service';
import { setOnAuthFailure } from '@/lib/api-client';
import { hasPermission, hasAnyPermission, hasAllPermissions } from '@/lib/permissions';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

export interface AuthContextValue {
  status: AuthStatus;
  session: SessionView | null;
  login: (email: string, password: string) => Promise<SessionView>;
  logout: () => Promise<void>;
  /** Re-run session restoration (e.g. after a permission change). */
  reload: () => Promise<void>;
  can: (permission: string) => boolean;
  canAny: (permissions: string[]) => boolean;
  canAll: (permissions: string[]) => boolean;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [session, setSession] = useState<SessionView | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');
  const mounted = useRef(true);
  const didRestore = useRef(false);

  const restore = useCallback(async () => {
    const restored = await authService.restore();
    if (!mounted.current) return;
    setSession(restored);
    setStatus(restored ? 'authenticated' : 'unauthenticated');
  }, []);

  // Initial session restoration on mount. The ref guard keeps this to a single
  // run even under React Strict Mode's double-invoke (restore() is also
  // single-flight at the service layer, so this is belt-and-suspenders).
  useEffect(() => {
    mounted.current = true;
    if (!didRestore.current) {
      didRestore.current = true;
      void restore();
    }
    return () => {
      mounted.current = false;
    };
  }, [restore]);

  // A definitive auth failure anywhere in the API layer clears the session and
  // sends the user to login with an "expired" notice.
  useEffect(() => {
    setOnAuthFailure(() => {
      if (!mounted.current) return;
      setSession(null);
      setStatus('unauthenticated');
      router.replace('/login?reason=expired');
    });
    return () => setOnAuthFailure(null);
  }, [router]);

  const login = useCallback(async (email: string, password: string) => {
    const next = await authService.login(email, password);
    setSession(next);
    setStatus('authenticated');
    return next;
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    setSession(null);
    setStatus('unauthenticated');
    router.replace('/login');
  }, [router]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      session,
      login,
      logout,
      reload: restore,
      can: (permission) => (session ? hasPermission(session.permissions, permission) : false),
      canAny: (permissions) => (session ? hasAnyPermission(session.permissions, permissions) : false),
      canAll: (permissions) => (session ? hasAllPermissions(session.permissions, permissions) : false),
    }),
    [status, session, login, logout, restore],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
