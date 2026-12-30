'use client';

import { useCallback, useMemo, useState } from 'react';
import type { Paginated } from '@/types/api';
import { useApiResource } from './useApiResource';
import { useDebouncedValue } from './useDebouncedValue';

export interface ListQueryState {
  page: number;
  pageSize: number;
  sortBy?: string;
  sortDir: 'asc' | 'desc';
  search: string;
  filters: Record<string, string>;
}

export interface ListControllerOptions {
  pageSize?: number;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
  initialFilters?: Record<string, string>;
  /** Set false for endpoints without a text search param. */
  searchable?: boolean;
}

/**
 * Drives a server-backed list: page / pageSize / sort / debounced search /
 * arbitrary filters, fetched through a provided `fetcher`. Resetting search or
 * filters returns to page 1. Returns rows + meta + the full control surface used
 * by <ResourceList>.
 */
export function useListController<T>(
  fetcher: (query: Record<string, string | number | boolean | undefined>) => Promise<Paginated<T>>,
  options: ListControllerOptions = {},
) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(options.pageSize ?? 20);
  const [sortBy, setSortBy] = useState<string | undefined>(options.sortBy);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>(options.sortDir ?? 'desc');
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<Record<string, string>>(options.initialFilters ?? {});
  const debouncedSearch = useDebouncedValue(search, 350);

  const query = useMemo(() => {
    const q: Record<string, string | number | boolean | undefined> = { page, pageSize, sortBy, sortDir };
    if (options.searchable !== false && debouncedSearch.trim()) q.search = debouncedSearch.trim();
    for (const [k, v] of Object.entries(filters)) if (v) q[k] = v;
    return q;
  }, [page, pageSize, sortBy, sortDir, debouncedSearch, filters, options.searchable]);

  const key = JSON.stringify(query);
  const resource = useApiResource<Paginated<T>>(() => fetcher(query), [key]);

  const changeSearch = useCallback((value: string) => {
    setSearch(value);
    setPage(1);
  }, []);

  const setFilter = useCallback((name: string, value: string) => {
    setFilters((prev) => {
      const next = { ...prev };
      if (value) next[name] = value;
      else delete next[name];
      return next;
    });
    setPage(1);
  }, []);

  const clearFilters = useCallback(() => {
    setFilters({});
    setSearch('');
    setPage(1);
  }, []);

  const changeSort = useCallback((next: { sortBy: string; sortDir: 'asc' | 'desc' }) => {
    setSortBy(next.sortBy);
    setSortDir(next.sortDir);
  }, []);

  const hasActiveFilters = Boolean(search) || Object.values(filters).some(Boolean);

  return {
    rows: resource.data?.rows ?? [],
    meta: resource.data?.meta ?? { page, pageSize, total: 0 },
    loading: resource.loading,
    error: resource.error,
    reload: resource.reload,
    // state
    page,
    pageSize,
    sortBy,
    sortDir,
    search,
    filters,
    hasActiveFilters,
    // setters
    setPage,
    setPageSize,
    changeSort,
    changeSearch,
    setFilter,
    clearFilters,
  };
}
