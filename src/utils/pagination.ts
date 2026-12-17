import type { PageResponse } from '../types/erp';

const DEFAULT_PAGE_SIZE = 100; // Matches backend spring.data.web.pageable.max-page-size=100
const MAX_FETCH_PAGES = 50;

/**
 * Fetches all pages sequentially for user-scoped lists or small dropdown datasets
 * so frontend filtering, totals, and pagination operate over the complete dataset.
 */
export async function fetchAllPages<T>(
  fetcher: (page: number, size: number) => Promise<PageResponse<T>>,
  pageSize = DEFAULT_PAGE_SIZE,
): Promise<T[]> {
  const safeSize = Math.min(Math.max(1, pageSize), DEFAULT_PAGE_SIZE);
  const all: T[] = [];
  let page = 0;

  while (page < MAX_FETCH_PAGES) {
    const res = await fetcher(page, safeSize);
    const items = Array.isArray(res?.content) ? res.content : [];
    all.push(...items);

    const totalPages = res?.page?.totalPages ?? 1;
    if (page + 1 >= totalPages || items.length === 0) {
      break;
    }
    page += 1;
  }

  return all;
}

export function paginateItems<T>(items: T[], page: number, size: number): PageResponse<T> {
  const safeSize = Math.max(1, size);
  const totalElements = items.length;
  const totalPages = Math.max(1, Math.ceil(totalElements / safeSize));
  const safePage = Math.min(Math.max(0, page), totalPages - 1);
  const start = safePage * safeSize;

  return {
    content: items.slice(start, start + safeSize),
    page: {
      size: safeSize,
      number: safePage,
      totalElements,
      totalPages,
    },
  };
}

