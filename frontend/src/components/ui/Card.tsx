import { cn } from '@/lib/cn';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Elevation style: raised (default), inset well, or flat hairline. */
  elevation?: 'raised' | 'inset' | 'flat';
  padding?: 'none' | 'sm' | 'md' | 'lg';
  interactive?: boolean;
}

const PADDING = { none: '', sm: 'p-3', md: 'p-5', lg: 'p-6' } as const;

export function Card({ elevation = 'raised', padding = 'md', interactive, className, ...rest }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-lg',
        elevation === 'raised' && 'bg-surface shadow-neu',
        elevation === 'inset' && 'neu-inset',
        elevation === 'flat' && 'border border-border bg-surface',
        interactive && 'transition-shadow duration-200 hover:shadow-neu-lg',
        PADDING[padding],
        className,
      )}
      {...rest}
    />
  );
}

export function CardHeader({ className, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('mb-4 flex items-center justify-between gap-3', className)} {...rest} />;
}

export function CardTitle({ className, ...rest }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={cn('text-md font-semibold text-ink', className)} {...rest} />;
}

export function CardDescription({ className, ...rest }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn('text-sm text-ink-subtle', className)} {...rest} />;
}
