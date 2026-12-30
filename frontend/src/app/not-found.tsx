import { FileQuestion } from 'lucide-react';
import { FullPageMessage } from '@/components/feedback/FullPageMessage';

export default function NotFound() {
  return (
    <FullPageMessage
      code="404"
      icon={FileQuestion}
      tone="primary"
      title="Page not found"
      description="The page you’re looking for doesn’t exist or may have been moved."
      primaryAction={{ label: 'Back to dashboard', href: '/dashboard' }}
      secondaryAction={{ label: 'Sign in', href: '/login' }}
    />
  );
}
