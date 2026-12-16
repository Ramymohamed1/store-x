export interface Pagination {
  page: number;
  perPage: number;
  total: number;
  totalPages: number;
  offset: number;
  hasPrev: boolean;
  hasNext: boolean;
  from: number;
  to: number;
}

export function buildPagination(total: number, requestedPage: number, perPage: number): Pagination {
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const page = Math.min(Math.max(1, Math.trunc(requestedPage) || 1), totalPages);
  const offset = (page - 1) * perPage;
  return {
    page,
    perPage,
    total,
    totalPages,
    offset,
    hasPrev: page > 1,
    hasNext: page < totalPages,
    from: total === 0 ? 0 : offset + 1,
    to: Math.min(offset + perPage, total),
  };
}

/** Reads ?page= from a query string without trusting it. */
export function parsePage(value: unknown): number {
  const parsed = Number.parseInt(String(value ?? '1'), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}
