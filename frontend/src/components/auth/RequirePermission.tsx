'use client';

import { useAuth } from '@/hooks/useAuth';

export interface RequirePermissionProps {
  /** Any one of these permissions renders the children. */
  anyOf: string[];
  children: React.ReactNode;
  /** Shown when the user lacks the permission (default: nothing). */
  fallback?: React.ReactNode;
}

/**
 * Conditionally render UI based on the user's permissions. For display only;
 * backend authorization is the real boundary.
 */
export function RequirePermission({ anyOf, children, fallback = null }: RequirePermissionProps) {
  const { canAny } = useAuth();
  return <>{canAny(anyOf) ? children : fallback}</>;
}
