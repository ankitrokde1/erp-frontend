import { useMemo } from 'react';
import { useQuery, type QueryKey } from '@tanstack/react-query';
import { MISSING_ENDPOINTS, type MissingEndpointKey } from '../seed/missingEndpoints';
import { isSeedDataEnabled } from '../seed/seedConfig';

interface UseWithSeedFallbackOptions<T> {
  endpointKey: MissingEndpointKey;
  queryKey: QueryKey;
  /** Real backend query function if/when an endpoint exists; leave undefined when unimplemented */
  queryFn?: () => Promise<T>;
  seedFn: () => T;
  enabled?: boolean;
  staleTime?: number;
}

interface SeedFallbackResult<T> {
  data: T | undefined;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  isSeed: boolean;
  unavailable: boolean;
  refetch: () => void;
}

/**
 * Central seed-data access hook:
 * - Never masks errors from a real endpoint (401/403/404/500/network show normal error states).
 * - Only supplies seed data when endpointKey is registered in MISSING_ENDPOINTS
 *   and VITE_ENABLE_SEED_DATA=true.
 */
export function useWithSeedFallback<T>({
  endpointKey,
  queryKey,
  queryFn,
  seedFn,
  enabled = true,
  staleTime = 60_000,
}: UseWithSeedFallbackOptions<T>): SeedFallbackResult<T> {
  const isRegisteredMissing = endpointKey in MISSING_ENDPOINTS;
  const seedAllowed = isRegisteredMissing && isSeedDataEnabled();
  const hasRealQuery = typeof queryFn === 'function';

  const realQuery = useQuery({
    queryKey,
    queryFn: queryFn as () => Promise<T>,
    enabled: enabled && hasRealQuery,
    staleTime,
  });

  const seedData = useMemo(() => {
    if (hasRealQuery || !enabled || !seedAllowed) return undefined;
    return seedFn();
  }, [hasRealQuery, enabled, seedAllowed, seedFn]);

  if (hasRealQuery) {
    return {
      data: realQuery.data,
      isLoading: realQuery.isLoading,
      isError: realQuery.isError,
      error: realQuery.error,
      isSeed: false,
      unavailable: false,
      refetch: () => {
        void realQuery.refetch();
      },
    };
  }

  return {
    data: seedData,
    isLoading: false,
    isError: false,
    error: null,
    isSeed: seedAllowed && seedData !== undefined,
    unavailable: !seedAllowed,
    refetch: () => {},
  };
}
