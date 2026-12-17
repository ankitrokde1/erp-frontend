import { useQuery, type QueryKey } from '@tanstack/react-query';
import type { PageResponse } from '../types/erp';
import { fetchAllPages } from '../utils/pagination';

interface UseAllPagesOptions {
  enabled?: boolean;
  staleTime?: number;
  pageSize?: number;
}

/**
 * Shared hook that fetches all pages for a paginated endpoint cleanly so charts,
 * timelines, KPI totals, and CSV exports always reflect complete data.
 */
export function useAllPages<T>(
  queryKey: QueryKey,
  fetcher: (page: number, size: number) => Promise<PageResponse<T>>,
  options?: UseAllPagesOptions,
) {
  return useQuery({
    queryKey,
    queryFn: () => fetchAllPages(fetcher, options?.pageSize ?? 100),
    enabled: options?.enabled ?? true,
    staleTime: options?.staleTime ?? 60_000,
  });
}
