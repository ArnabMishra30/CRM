'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  className?: string;
}

/** Page navigation with an accessible range summary. */
export function Pagination({ page, pageSize, total, onPageChange, className }: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  const btn = (disabled: boolean) =>
    cn(
      'focus-ring inline-flex h-9 w-9 items-center justify-center rounded-md text-ink-muted transition-all',
      disabled ? 'cursor-not-allowed opacity-40' : 'bg-surface shadow-neu-sm hover:text-primary active:shadow-neu-pressed',
    );

  return (
    <div className={cn('flex flex-wrap items-center justify-between gap-3', className)}>
      <p className="text-sm text-ink-muted" aria-live="polite">
        {total === 0 ? 'No results' : <>Showing <span className="font-medium text-ink">{from}–{to}</span> of <span className="font-medium text-ink">{total}</span></>}
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          className={btn(page <= 1)}
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft className="h-[18px] w-[18px]" aria-hidden />
        </button>
        <span className="min-w-[5rem] text-center text-sm text-ink-muted">
          Page <span className="font-medium text-ink">{page}</span> / {totalPages}
        </span>
        <button
          type="button"
          className={btn(page >= totalPages)}
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          aria-label="Next page"
        >
          <ChevronRight className="h-[18px] w-[18px]" aria-hidden />
        </button>
      </div>
    </div>
  );
}
