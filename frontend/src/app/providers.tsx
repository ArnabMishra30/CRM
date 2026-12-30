'use client';

import { ToastProvider } from '@/components/ui';
import { AuthProvider } from '@/components/auth/AuthProvider';

/** Client-side context providers mounted once at the app root. */
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ToastProvider>
      <AuthProvider>{children}</AuthProvider>
    </ToastProvider>
  );
}
