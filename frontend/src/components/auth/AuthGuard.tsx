'use client';

import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Lock } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { LoadingState } from '@/components/ui';
import { Brand } from '@/components/layout/Brand';
import { FullPageMessage } from '@/components/feedback/FullPageMessage';

export interface AuthGuardProps {
  children: React.ReactNode;
  /** Optional route-level permission gate (any-of). */
  requiredPermissions?: string[];
}

/**
 * Gates the authenticated area. Waits for session restoration, redirects
 * unauthenticated users to login, and renders a 403 for a signed-in user who
 * lacks the route's permission. This is a UX convenience — the backend still
 * authorizes every request.
 */
export function AuthGuard({ children, requiredPermissions }: AuthGuardProps) {
  const { status, canAny, session } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const mustReset = status === 'authenticated' && Boolean(session?.mustResetPwd) && pathname !== '/change-password';

  useEffect(() => {
    if (status === 'unauthenticated') {
      const next = encodeURIComponent(pathname || '/dashboard');
      router.replace(`/login?next=${next}`);
    } else if (mustReset) {
      // Admin-set temporary password not yet changed: force the reset first.
      router.replace('/change-password');
    }
  }, [status, mustReset, router, pathname]);

  if (status === 'loading') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-bg">
        <Brand />
        <LoadingState label="Restoring your session…" />
      </div>
    );
  }

  if (status === 'unauthenticated') {
    // Redirect is in flight; render the same restoring shell to avoid a flash.
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-bg">
        <Brand />
        <LoadingState label="Redirecting to sign in…" />
      </div>
    );
  }

  if (mustReset) {
    // Redirect to the password-reset screen is in flight.
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-bg">
        <Brand />
        <LoadingState label="Redirecting…" />
      </div>
    );
  }

  if (requiredPermissions && requiredPermissions.length > 0 && !canAny(requiredPermissions)) {
    return (
      <FullPageMessage
        code="403"
        icon={Lock}
        tone="danger"
        title="Access denied"
        description="Your account doesn’t have permission to view this page. If you think this is a mistake, contact an administrator."
        primaryAction={{ label: 'Back to dashboard', href: '/dashboard' }}
      />
    );
  }

  return <>{children}</>;
}
