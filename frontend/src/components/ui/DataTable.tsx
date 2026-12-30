'use client';

import { ArrowUp, ArrowDown, ChevronsUpDown } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Skeleton } from './Skeleton';
import { EmptyState, ErrorState } from './states';

export interface Column<T> {
  key: string;
  header: string;
  render?: (row: T) => React.ReactNode;
  align?: 'left' | 'right' | 'center';
  className?: string;
  headerClassName?: string;
  /** Hidden in the mobile card layout. */
  hideOnMobile?: boolean;
  /** Used as the card title on mobile. */
  primary?: boolean;
  sortable?: boolean;
}

export interface SortState {
  sortBy: string;
  sortDir: 'asc' | 'desc';
}

export interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  rowKey: (row: T) => string;
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
  onRowClick?: (row: T) => void;
  sort?: SortState;
  onSortChange?: (sort: SortState) => void;
  emptyTitle?: string;
  emptyDescription?: string;
  /** Rows shown by the skeleton while loading. */
  skeletonRows?: number;
  className?: string;
}

function alignClass(align?: Column<unknown>['align']) {
  return align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left';
}

/**
 * Responsive data table: a real table on tablet/desktop (horizontally scrollable
 * if needed) and a stacked card layout on mobile so there is never horizontal
 * overflow on small screens. Handles loading, empty and error states.
 */
export function DataTable<T>({
  columns,
  data,
  rowKey,
  loading,
  error,
  onRetry,
  onRowClick,
  sort,
  onSortChange,
  emptyTitle = 'Nothing here yet',
  emptyDescription = 'There are no records to display.',
  skeletonRows = 5,
  className,
}: DataTableProps<T>) {
  const cell = (row: T, col: Column<T>) =>
    col.render ? col.render(row) : ((row as Record<string, unknown>)[col.key] as React.ReactNode);

  const toggleSort = (col: Column<T>) => {
    if (!col.sortable || !onSortChange) return;
    const isActive = sort?.sortBy === col.key;
    const nextDir: 'asc' | 'desc' = isActive && sort?.sortDir === 'asc' ? 'desc' : 'asc';
    onSortChange({ sortBy: col.key, sortDir: nextDir });
  };

  if (error) {
    return <ErrorState onRetry={onRetry} />;
  }

  return (
    <div className={className}>
      {/* Desktop / tablet table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-border">
              {columns.map((col) => {
                const active = sort?.sortBy === col.key;
                return (
                  <th
                    key={col.key}
                    scope="col"
                    aria-sort={active ? (sort?.sortDir === 'asc' ? 'ascending' : 'descending') : undefined}
                    className={cn('px-3 py-2.5 text-xs font-semibold uppercase tracking-wide text-ink-subtle', alignClass(col.align), col.headerClassName)}
                  >
                    {col.sortable && onSortChange ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(col)}
                        className="focus-ring inline-flex items-center gap-1 rounded-sm hover:text-ink"
                      >
                        {col.header}
                        {active ? (
                          sort?.sortDir === 'asc' ? (
                            <ArrowUp className="h-3.5 w-3.5" aria-hidden />
                          ) : (
                            <ArrowDown className="h-3.5 w-3.5" aria-hidden />
                          )
                        ) : (
                          <ChevronsUpDown className="h-3.5 w-3.5 opacity-50" aria-hidden />
                        )}
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: skeletonRows }).map((_, r) => (
                <tr key={r} className="border-b border-border/60">
                  {columns.map((col) => (
                    <td key={col.key} className="px-3 py-3">
                      <Skeleton className="h-4 w-full max-w-[12rem]" />
                    </td>
                  ))}
                </tr>
              ))
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={columns.length}>
                  <EmptyState title={emptyTitle} description={emptyDescription} />
                </td>
              </tr>
            ) : (
              data.map((row) => (
                <tr
                  key={rowKey(row)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={cn(
                    'border-b border-border/60 transition-colors last:border-0',
                    onRowClick && 'cursor-pointer hover:bg-surface-sunken/60',
                  )}
                >
                  {columns.map((col) => (
                    <td key={col.key} className={cn('px-3 py-3 text-base text-ink', alignClass(col.align), col.className)}>
                      {cell(row, col)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile card layout */}
      <div className="flex flex-col gap-3 md:hidden">
        {loading ? (
          Array.from({ length: skeletonRows }).map((_, r) => (
            <div key={r} className="rounded-md border border-border p-4">
              <Skeleton className="mb-2 h-4 w-1/2" />
              <Skeleton className="h-3 w-3/4" />
            </div>
          ))
        ) : data.length === 0 ? (
          <EmptyState title={emptyTitle} description={emptyDescription} />
        ) : (
          data.map((row) => {
            const mobileCols = columns.filter((c) => !c.hideOnMobile);
            const primary = mobileCols.find((c) => c.primary);
            const rest = mobileCols.filter((c) => !c.primary);
            return (
              <div
                key={rowKey(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={cn('rounded-md border border-border bg-surface p-4', onRowClick && 'cursor-pointer active:bg-surface-sunken/60')}
              >
                {primary && <div className="mb-2 text-base font-semibold text-ink">{cell(row, primary)}</div>}
                <dl className="flex flex-col gap-1.5">
                  {rest.map((col) => (
                    <div key={col.key} className="flex items-center justify-between gap-3">
                      <dt className="text-xs font-medium uppercase tracking-wide text-ink-subtle">{col.header}</dt>
                      <dd className="text-sm text-ink">{cell(row, col)}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
