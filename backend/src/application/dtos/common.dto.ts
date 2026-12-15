import { z } from 'zod';

/** `?page=&pageSize=` query parameters with sane bounds. */
export const pageQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

/** Boolean query flag written as `true` / `false`. */
export const booleanQueryFlag = z
  .enum(['true', 'false'])
  .transform((value) => value === 'true')
  .optional();

/** Route parameter `:id` holding a UUID. */
export const idParamSchema = z.object({ id: z.string().uuid('Invalid identifier') });

/** Paginated response envelope. */
export interface PaginatedResponse<T> {
  data: T[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
}

/**
 * @description Wraps a page of items into the standard response envelope.
 * @param items - Items of the current page.
 * @param total - Total number of matching items.
 * @param page - Current page (1-based).
 * @param pageSize - Page size.
 * @returns The paginated response.
 */
export function toPaginatedResponse<T>(
  items: T[],
  total: number,
  page: number,
  pageSize: number,
): PaginatedResponse<T> {
  return {
    data: items,
    meta: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
  };
}
