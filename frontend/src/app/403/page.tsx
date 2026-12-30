import { Lock } from 'lucide-react';
import type { Metadata } from 'next';
import { FullPageMessage } from '@/components/feedback/FullPageMessage';

export const metadata: Metadata = { title: 'Access denied' };

export default function ForbiddenPage() {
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
