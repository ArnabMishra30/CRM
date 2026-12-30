import { cn } from '@/lib/cn';

export interface DescriptionItem {
  label: string;
  value: React.ReactNode;
  span?: boolean; // full width
}

/** Responsive label/value grid for detail pages. */
export function DescriptionList({
  items,
  columns = 2,
  className,
}: {
  items: DescriptionItem[];
  columns?: 1 | 2 | 3;
  className?: string;
}) {
  const cols = columns === 3 ? 'sm:grid-cols-3' : columns === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-1';
  return (
    <dl className={cn('grid grid-cols-1 gap-x-6 gap-y-4', cols, className)}>
      {items.map((item, i) => (
        <div key={i} className={cn('min-w-0', item.span && 'sm:col-span-full')}>
          <dt className="text-xs font-medium uppercase tracking-wide text-ink-subtle">{item.label}</dt>
          <dd className="mt-1 break-words text-base text-ink">{item.value ?? '—'}</dd>
        </div>
      ))}
    </dl>
  );
}
