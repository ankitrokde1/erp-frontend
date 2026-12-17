import { useMemo } from 'react';
import { useQueries } from '@tanstack/react-query';
import { tasksApi } from '../api/tasks.api';
import type { TaskResponse } from '../types/erp';
import { fetchAllPages } from '../utils/pagination';

interface UseTasksByProjectsOptions {
  enabled?: boolean;
  staleTime?: number;
}

/**
 * Fetches full task lists for multiple projects in parallel via React Query
 * so PM dashboards, Kanban boards, and timesheet pickers operate on complete data.
 */
export function useTasksByProjects(
  projectIds: number[],
  options?: UseTasksByProjectsOptions,
) {
  const uniqueIds = useMemo(
    () => Array.from(new Set(projectIds.filter((id) => Number.isFinite(id) && id > 0))),
    [projectIds],
  );

  const enabled = options?.enabled ?? true;
  const staleTime = options?.staleTime ?? 60_000;

  const queries = useQueries({
    queries: uniqueIds.map((projectId) => ({
      queryKey: ['tasks', 'project-all', projectId],
      queryFn: () =>
        fetchAllPages((p, s) => tasksApi.listByProject(projectId, { page: p, size: s })),
      enabled: enabled && projectId > 0,
      staleTime,
    })),
  });

  const tasks = useMemo(() => {
    const merged: TaskResponse[] = [];
    for (const q of queries) {
      if (q.data) merged.push(...q.data);
    }
    return merged;
  }, [queries]);

  const tasksByProject = useMemo(() => {
    const map = new Map<number, TaskResponse[]>();
    for (let i = 0; i < uniqueIds.length; i += 1) {
      const pid = uniqueIds[i];
      map.set(pid, queries[i]?.data ?? []);
    }
    return map;
  }, [uniqueIds, queries]);

  const isLoading = uniqueIds.length > 0 && queries.some((q) => q.isLoading);
  const isFetching = queries.some((q) => q.isFetching);
  const errorQuery = queries.find((q) => q.isError);

  const refetchAll = async () => {
    await Promise.all(queries.map((q) => q.refetch()));
  };

  return {
    tasks,
    tasksByProject,
    isLoading,
    isFetching,
    isError: Boolean(errorQuery),
    error: errorQuery?.error ?? null,
    refetchAll,
  };
}
