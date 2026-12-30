import { Wrench } from 'lucide-react';
import { cn } from '@/lib/cn';

/** Product wordmark. Generic SOMS branding — not tied to any real company. */
export function Brand({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary text-white shadow-neu-sm">
        <Wrench className="h-5 w-5" aria-hidden />
      </span>
      {!compact && (
        <span className="flex flex-col leading-tight">
          <span className="text-md font-semibold tracking-tight text-ink">SOMS</span>
          <span className="text-2xs text-ink-subtle">Service Operations</span>
        </span>
      )}
    </div>
  );
}
