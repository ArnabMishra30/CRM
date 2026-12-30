/**
 * Pagination, sorting and date-range helpers for list endpoints.
 *
 * Centralised so every list endpoint behaves the same: 1-based `page`, bounded
 * `pageSize`, and a safe sort whitelist (a client can never sort by an
 * arbitrary column — only fields the endpoint allows).
 */
import { z } from 'zod';

export const DEFAULT_PAGE_SIZE = 25;
export const MAX_PAGE_SIZE = 100;

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
  sortBy: z.string().optional(),
  sortDir: z.enum(['asc', 'desc']).default('desc'),
});

/**
 * Resolve Prisma skip/take + orderBy from parsed query params.
 * @param params parsed { page, pageSize, sortBy, sortDir }
 * @param allowedSortFields whitelist of sortable fields
 * @param defaultSortField fallback when sortBy is absent or not allowed
 */
export function resolvePaging(params, allowedSortFields, defaultSortField = 'createdAt') {
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? DEFAULT_PAGE_SIZE;
  const sortDir = params.sortDir ?? 'desc';
  const sortBy =
    params.sortBy && allowedSortFields.includes(params.sortBy) ? params.sortBy : defaultSortField;

  return {
    page,
    pageSize,
    skip: (page - 1) * pageSize,
    take: pageSize,
    orderBy: { [sortBy]: sortDir },
  };
}
