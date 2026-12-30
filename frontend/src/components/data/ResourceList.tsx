'use client';

import { X } from 'lucide-react';
import { Card, DataTable, Pagination, SearchInput, Button, type Column } from '@/components/ui';
import type { ApiError } from '@/lib/api-error';
import type { PageMeta } from '@/types/api';
import { cn } from '@/lib/cn';

/** The slice of a useListController result that ResourceList consumes. */
export interface ListController<T> {
  rows: T[];
  meta: PageMeta;
  loading: boolean;
  error: ApiError | null;
  reload: () => void;
  sortBy?: string;
  sortDir: 'asc' | 'desc';
  changeSort: (next: { sortBy: string; sortDir: 'asc' | 'desc' }) => void;
  search: string;
  changeSearch: (value: string) => void;
  setPage: (page: number) => void;
  hasActiveFilters: boolean;
  clearFilters: () => void;
}

export interface ResourceListProps<T> {
  controller: ListController<T>;
  columns: Column<T>[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  searchable?: boolean;
  searchPlaceholder?: string;
  /** Filter controls rendered in the toolbar (wire to controller.setFilter). */
  filters?: React.ReactNode;
  /** Right-aligned actions (e.g. a "New" button). */
  actions?: React.ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  className?: string;
}

export function ResourceList<T>({
  controller,
  columns,
  rowKey,
  onRowClick,
  searchable = true,
  searchPlaceholder = 'Search…',
  filters,
  actions,
  emptyTitle,
  emptyDescription,
  className,
}: ResourceListProps<T>) {
  const c = controller;
  return (
    <Card padding="none" className={cn('flex flex-col overflow-hidden', className)}>
      <div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          {searchable && (
            <SearchInput
              value={c.search}
              onChange={(e) => c.changeSearch(e.target.value)}
              onClear={() => c.changeSearch('')}
              placeholder={searchPlaceholder}
              containerClassName="w-full sm:w-64"
              aria-label="Search"
            />
          )}
          {filters}
          {c.hasActiveFilters && (
            <Button variant="ghost" size="sm" leftIcon={X} onClick={c.clearFilters}>
              Clear
            </Button>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>

      <div className="p-2 sm:p-3">
        <DataTable<T>
          columns={columns}
          data={c.rows}
          rowKey={rowKey}
          loading={c.loading}
          error={Boolean(c.error)}
          onRetry={c.reload}
          onRowClick={onRowClick}
          sort={c.sortBy ? { sortBy: c.sortBy, sortDir: c.sortDir } : undefined}
          onSortChange={c.changeSort}
          emptyTitle={emptyTitle}
          emptyDescription={emptyDescription}
        />
      </div>

      {c.meta.total > c.meta.pageSize && (
        <div className="border-t border-border p-4">
          <Pagination page={c.meta.page} pageSize={c.meta.pageSize} total={c.meta.total} onPageChange={c.setPage} />
        </div>
      )}
    </Card>
  );
}
