import { cn } from '@/lib/cn';

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Render as a circle (e.g. avatar placeholder). */
  circle?: boolean;
}

/** Shimmering placeholder used while data loads. Decorative (aria-hidden). */
export function Skeleton({ circle, className, ...rest }: SkeletonProps) {
  return (
    <div
      aria-hidden
      className={cn(
        'shimmer relative overflow-hidden bg-surface-sunken',
        circle ? 'rounded-full' : 'rounded-md',
        className,
      )}
      {...rest}
    />
  );
}

/** A multi-line text skeleton. */
export function SkeletonText({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} className={cn('h-3.5', i === lines - 1 ? 'w-2/3' : 'w-full')} />
      ))}
    </div>
  );
}
