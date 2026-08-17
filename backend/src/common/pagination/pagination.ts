export interface PaginatedResult<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export const calculateSkip = (page: number, limit: number): number =>
  (page - 1) * limit;

export function buildPaginatedResult<T>(
  data: T[],
  total: number,
  page: number,
  limit: number,
): PaginatedResult<T> {
  return {
    data,
    meta: {
      total,
      page,
      limit,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
    },
  };
}

export const DEFAULT_PAGE = 1;
export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 100;

export function normalizePagination(page?: number, limit?: number): {
  page: number;
  limit: number;
} {
  const resolvedPage = page !== undefined && page >= 1 ? page : DEFAULT_PAGE;
  const rawLimit =
    limit !== undefined && limit >= 1 ? limit : DEFAULT_LIMIT;
  const resolvedLimit = Math.min(rawLimit, MAX_LIMIT);

  return { page: resolvedPage, limit: resolvedLimit };
}
