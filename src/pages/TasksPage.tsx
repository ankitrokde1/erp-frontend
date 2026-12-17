import { Suspense, lazy, useMemo, useState } from 'react';
import { keepPreviousData, useMutation, useQueryClient } from '@tanstack/react-query';
import { Columns3, FolderKanban, ListFilter, Pencil, Plus, Table2, Trash2, UserCheck } from 'lucide-react';
import { adminApi } from '../api/admin.api';
import { projectsApi } from '../api/projects.api';
import { tasksApi } from '../api/tasks.api';
import { TaskFormModal } from '../components/tasks/TaskFormModal';
import { FULL_KANBAN_COLUMNS } from '../constants/kanban';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorAlert } from '../components/ui/ErrorAlert';
import { FilterMenu, type FilterFieldConfig } from '../components/ui/FilterMenu';
import { PageHeader } from '../components/ui/PageHeader';
import { Pagination } from '../components/ui/Pagination';
import { SkeletonBlock, SkeletonTable } from '../components/ui/Skeleton';
import { useToast } from '../context/toastContextValue';
import { Toolbar } from '../components/ui/Toolbar';
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  TASK_TYPES,
  formatEnumLabel,
} from '../constants/enums';
import { useAuth } from '../context/authContextValue';
import { useAllPages } from '../hooks/useAllPages';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { useTasksByProjects } from '../hooks/useTasksByProjects';
import type { TaskPriority, TaskResponse, TaskStatus, TaskType } from '../types/erp';
import { getLocalDaysFromNowIso, getLocalTodayIso } from '../utils/date';
import { formatDate, parseApiError } from '../utils/format';
import { paginateItems } from '../utils/pagination';

const KanbanBoard = lazy(() =>
  import('../components/tasks/KanbanBoard').then((m) => ({ default: m.KanbanBoard })),
);

type TasksViewMode = 'my' | 'project' | 'table';
type DueDateFilter = '' | 'OVERDUE' | 'TODAY' | 'THIS_WEEK' | 'NO_DUE';

function getStoredView(userId: number | undefined, canManageProjects: boolean): TasksViewMode {
  const key = `veridoxa_tasks_view_${userId ?? 'guest'}`;
  const raw = window.localStorage.getItem(key);
  if (raw === 'my' || raw === 'table') return raw;
  if (raw === 'project' && canManageProjects) return 'project';
  return canManageProjects ? 'project' : 'my';
}

export function TasksPage() {
  const { hasPermission, user } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();

  const canUpdate = hasPermission('TASK_UPDATE');
  const canManageProjects = hasPermission('PROJECT_MANAGE');
  const canReadUsers = hasPermission('USER_READ');
  const storageKey = `veridoxa_tasks_view_${user?.id ?? 'guest'}`;

  const [viewMode, setViewModeState] = useState<TasksViewMode>(() =>
    getStoredView(user?.id, canManageProjects),
  );
  const setViewMode = (mode: TasksViewMode) => {
    setViewModeState(mode);
    window.localStorage.setItem(storageKey, mode);
    setPage(0);
  };

  // Filters
  const [selectedProjectId, setSelectedProjectId] = useState<number>(0); // 0 = All Projects
  const [assigneeFilter, setAssigneeFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<TaskStatus | ''>('');
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | ''>('');
  const [typeFilter, setTypeFilter] = useState<TaskType | ''>('');
  const [dueFilter, setDueFilter] = useState<DueDateFilter>('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 250);
  const [page, setPage] = useState(0);

  // Modals / pending state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TaskResponse | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TaskResponse | null>(null);
  const [updatingTaskId, setUpdatingTaskId] = useState<number | null>(null);

  const projectsQuery = useAllPages(
    ['projects', 'all-options'],
    (p, s) => projectsApi.list({ page: p, size: s }),
    { staleTime: 60_000 },
  );

  const projects = useMemo(() => projectsQuery.data || [], [projectsQuery.data]);
  const projectNameById = useMemo(
    () => new Map(projects.map((p) => [p.id, p.name])),
    [projects],
  );

  const usersQuery = useAllPages(
    ['users', 'all-options'],
    (p, s) => adminApi.listUsers({ page: p, size: s }),
    { enabled: canManageProjects && canReadUsers, staleTime: 120_000 },
  );

  const myTasksQuery = useAllPages(
    ['tasks', 'my', 'all'],
    (p, s) => tasksApi.listMy({ page: p, size: s }),
    { enabled: viewMode === 'my' || !canManageProjects, staleTime: 60_000 },
  );

  const targetProjectIds = useMemo(() => {
    if (!canManageProjects) return [];
    if (selectedProjectId > 0) return [selectedProjectId];
    return projects.map((p) => p.id);
  }, [canManageProjects, selectedProjectId, projects]);

  const projectTasksMultiQuery = useTasksByProjects(targetProjectIds, {
    enabled: canManageProjects && (viewMode === 'project' || viewMode === 'table') && targetProjectIds.length > 0,
    staleTime: 60_000,
  });

  // Optimistic status update with rollback
  const statusMutation = useMutation({
    mutationFn: ({ task, nextStatus }: { task: TaskResponse; nextStatus: TaskStatus }) =>
      tasksApi.update(task.id, {
        title: task.title,
        description: task.description || undefined,
        projectId: task.projectId,
        assigneeId: task.assigneeId,
        taskType: task.taskType,
        priority: task.priority,
        status: nextStatus,
        estimatedHours: task.estimatedHours,
        loggedHours: task.loggedHours,
        dueDate: task.dueDate,
      }),
    onMutate: async ({ task, nextStatus }) => {
      setUpdatingTaskId(task.id);
      const projKey = ['tasks', 'project-all', task.projectId];
      const myKey = ['tasks', 'my', 'all'];
      await qc.cancelQueries({ queryKey: projKey });
      await qc.cancelQueries({ queryKey: myKey });

      const prevProj = qc.getQueryData<TaskResponse[]>(projKey);
      const prevMy = qc.getQueryData<TaskResponse[]>(myKey);

      if (prevProj) {
        qc.setQueryData<TaskResponse[]>(
          projKey,
          prevProj.map((t) => (t.id === task.id ? { ...t, status: nextStatus } : t)),
        );
      }
      if (prevMy) {
        qc.setQueryData<TaskResponse[]>(
          myKey,
          prevMy.map((t) => (t.id === task.id ? { ...t, status: nextStatus } : t)),
        );
      }
      return { projKey, prevProj, myKey, prevMy };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prevProj) qc.setQueryData(ctx.projKey, ctx.prevProj);
      if (ctx?.prevMy) qc.setQueryData(ctx.myKey, ctx.prevMy);
      showToast(parseApiError(err).message, 'error');
    },
    onSuccess: (_saved, { task, nextStatus }) => {
      showToast(`${task.taskKey} moved to ${formatEnumLabel(nextStatus)}`, 'success');
      qc.invalidateQueries({ queryKey: ['tasks'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onSettled: () => setUpdatingTaskId(null),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => tasksApi.remove(id),
    onSuccess: () => {
      showToast('Task deleted', 'success');
      qc.invalidateQueries({ queryKey: ['tasks'] });
      qc.invalidateQueries({ queryKey: ['projects'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      setDeleteTarget(null);
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const rawTasks: TaskResponse[] = useMemo(() => {
    if (!canManageProjects || viewMode === 'my') {
      return myTasksQuery.data || [];
    }
    return projectTasksMultiQuery.tasks;
  }, [canManageProjects, viewMode, myTasksQuery.data, projectTasksMultiQuery.tasks]);

  const todayIso = getLocalTodayIso();
  const weekAheadIso = getLocalDaysFromNowIso(7);

  const filteredTasks = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return rawTasks.filter((t) => {
      if (viewMode === 'my' && selectedProjectId > 0 && t.projectId !== selectedProjectId) {
        return false;
      }
      if (assigneeFilter === 'UNASSIGNED' && t.assigneeId !== null) return false;
      if (
        assigneeFilter &&
        assigneeFilter !== 'UNASSIGNED' &&
        String(t.assigneeId ?? '') !== assigneeFilter
      ) {
        return false;
      }
      if (statusFilter && t.status !== statusFilter) return false;
      if (priorityFilter && t.priority !== priorityFilter) return false;
      if (typeFilter && t.taskType !== typeFilter) return false;
      if (dueFilter === 'OVERDUE' && (!t.dueDate || t.dueDate >= todayIso || t.status === 'DONE')) {
        return false;
      }
      if (dueFilter === 'TODAY' && t.dueDate !== todayIso) return false;
      if (
        dueFilter === 'THIS_WEEK' &&
        (!t.dueDate || t.dueDate < todayIso || t.dueDate > weekAheadIso)
      ) {
        return false;
      }
      if (dueFilter === 'NO_DUE' && t.dueDate) return false;

      if (q) {
        const projName = projectNameById.get(t.projectId) || '';
        const match =
          t.taskKey.toLowerCase().includes(q) ||
          t.title.toLowerCase().includes(q) ||
          (t.description || '').toLowerCase().includes(q) ||
          (t.assigneeName || '').toLowerCase().includes(q) ||
          t.projectCode.toLowerCase().includes(q) ||
          projName.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [
    rawTasks,
    viewMode,
    selectedProjectId,
    assigneeFilter,
    statusFilter,
    priorityFilter,
    typeFilter,
    dueFilter,
    todayIso,
    weekAheadIso,
    debouncedSearch,
    projectNameById,
  ]);

  const columnTotals = useMemo(() => {
    const counts: Partial<Record<TaskStatus, number>> = {};
    for (const s of TASK_STATUSES) {
      counts[s] = filteredTasks.filter((t) => t.status === s).length;
    }
    return counts;
  }, [filteredTasks]);

  const paged = useMemo(() => paginateItems(filteredTasks, page, 20), [filteredTasks, page]);
  const isBoardLoading =
    projectsQuery.isLoading ||
    (viewMode === 'my' || !canManageProjects
      ? myTasksQuery.isLoading
      : projectTasksMultiQuery.isLoading);
  const isBoardError =
    viewMode === 'my' || !canManageProjects
      ? myTasksQuery.isError
      : projectTasksMultiQuery.isError;
  const boardError =
    viewMode === 'my' || !canManageProjects ? myTasksQuery.error : projectTasksMultiQuery.error;

  const assigneeOptions = useMemo(() => {
    const seen = new Map<number, string>();
    for (const u of usersQuery.data || []) {
      if (u.active) seen.set(u.id, `${u.fullName} (${u.employeeCode})`);
    }
    for (const t of rawTasks) {
      if (t.assigneeId && t.assigneeName && !seen.has(t.assigneeId)) {
        seen.set(t.assigneeId, t.assigneeName);
      }
    }
    return [
      { value: 'UNASSIGNED', label: 'Unassigned' },
      ...Array.from(seen.entries()).map(([id, label]) => ({ value: String(id), label })),
    ];
  }, [usersQuery.data, rawTasks]);

  const filterFields: FilterFieldConfig[] = [
    ...(canManageProjects && canReadUsers
      ? [{ key: 'assigneeId', label: 'Assignee', options: assigneeOptions } satisfies FilterFieldConfig]
      : []),
    {
      key: 'priority',
      label: 'Priority',
      options: TASK_PRIORITIES.map((p) => ({ value: p, label: p })),
    },
    {
      key: 'taskType',
      label: 'Task Type',
      options: TASK_TYPES.map((t) => ({ value: t, label: formatEnumLabel(t) })),
    },
    {
      key: 'dueDate',
      label: 'Due Window',
      options: [
        { value: 'OVERDUE', label: 'Overdue' },
        { value: 'TODAY', label: 'Due Today' },
        { value: 'THIS_WEEK', label: 'Due Next 7 Days' },
        { value: 'NO_DUE', label: 'No Due Date' },
      ],
    },
    ...(viewMode === 'table'
      ? [
          {
            key: 'status',
            label: 'Status',
            options: TASK_STATUSES.map((s) => ({ value: s, label: formatEnumLabel(s) })),
          } satisfies FilterFieldConfig,
        ]
      : []),
  ];

  // Keep variable unused-safe with placeholderData pattern reference
  void keepPreviousData;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Tasks & Kanban Board"
        subtitle="Filter across complete project task lists, drag cards across workflow stages, or switch to table view."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {/* Three-way view switcher persisted per user */}
            <div
              role="group"
              aria-label="Tasks view selector"
              className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 shadow-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <button
                type="button"
                aria-pressed={viewMode === 'my'}
                onClick={() => setViewMode('my')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                  viewMode === 'my'
                    ? 'bg-brand-600 text-[var(--brand-on-primary)] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <UserCheck className="h-3.5 w-3.5" />
                My Tasks
              </button>
              {canManageProjects && (
                <button
                  type="button"
                  aria-pressed={viewMode === 'project'}
                  onClick={() => setViewMode('project')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                    viewMode === 'project'
                      ? 'bg-brand-600 text-[var(--brand-on-primary)] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Columns3 className="h-3.5 w-3.5" />
                  By Project
                </button>
              )}
              <button
                type="button"
                aria-pressed={viewMode === 'table'}
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                  viewMode === 'table'
                    ? 'bg-brand-600 text-[var(--brand-on-primary)] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Table2 className="h-3.5 w-3.5" />
                Table
              </button>
            </div>

            {canUpdate && (
              <Button
                onClick={() => {
                  setEditing(null);
                  setModalOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Create Task
              </Button>
            )}
          </div>
        }
      />

      {/* Project scope selector + Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <FolderKanban className="h-4 w-4 text-brand-600 dark:text-brand-400" />
            <span>Project:</span>
          </div>
          <select
            aria-label="Filter by project"
            value={selectedProjectId}
            onChange={(e) => {
              setSelectedProjectId(Number(e.target.value));
              setPage(0);
            }}
            className="input-field w-full py-1.5 text-xs font-semibold sm:w-72"
          >
            <option value={0}>All Projects ({projects.length})</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.projectCode} — {p.name}
              </option>
            ))}
          </select>
          <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            <ListFilter className="h-3 w-3" />
            Showing {filteredTasks.length} of {rawTasks.length} loaded tasks (full dataset filter)
          </span>
        </div>
      </div>

      <Toolbar
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(0);
        }}
        searchPlaceholder="Search by key, title, description, assignee, project..."
        rightSlot={
          <FilterMenu
            fields={filterFields}
            values={{
              ...(assigneeFilter ? { assigneeId: assigneeFilter } : {}),
              ...(priorityFilter ? { priority: priorityFilter } : {}),
              ...(typeFilter ? { taskType: typeFilter } : {}),
              ...(dueFilter ? { dueDate: dueFilter } : {}),
              ...(statusFilter ? { status: statusFilter } : {}),
            }}
            onApply={(next) => {
              setAssigneeFilter(next.assigneeId || '');
              setPriorityFilter((next.priority as TaskPriority) || '');
              setTypeFilter((next.taskType as TaskType) || '');
              setDueFilter((next.dueDate as DueDateFilter) || '');
              setStatusFilter((next.status as TaskStatus) || '');
              setPage(0);
            }}
          />
        }
      />

      {isBoardError ? (
        <ErrorAlert
          error={boardError}
          title="Failed to load tasks"
          onRetry={() => {
            if (!canManageProjects || viewMode === 'my') {
              myTasksQuery.refetch();
            } else {
              projectTasksMultiQuery.refetchAll();
            }
          }}
        />
      ) : viewMode === 'table' ? (
        <div className="surface-card overflow-hidden">
          {isBoardLoading ? (
            <SkeletonTable rows={6} columns={canUpdate || canManageProjects ? 8 : 7} />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="table-head">
                    <tr>
                      <th className="px-4 py-3">Key</th>
                      <th className="px-4 py-3">Title &amp; Project</th>
                      <th className="px-4 py-3">Type / Priority</th>
                      <th className="px-4 py-3">Assignee</th>
                      <th className="px-4 py-3">Hours</th>
                      <th className="px-4 py-3">Due</th>
                      <th className="px-4 py-3">Status</th>
                      {(canUpdate || canManageProjects) && (
                        <th className="px-4 py-3 text-right">Actions</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="table-divide">
                    {paged.content.length === 0 ? (
                      <tr>
                        <td colSpan={canUpdate || canManageProjects ? 8 : 7}>
                          <EmptyState message="No tasks match the current filters." />
                        </td>
                      </tr>
                    ) : (
                      paged.content.map((t) => {
                        const overdue = Boolean(
                          t.dueDate && t.dueDate < todayIso && t.status !== 'DONE',
                        );
                        return (
                          <tr key={t.id} className="table-row-hover">
                            <td className="px-4 py-3 font-mono font-semibold text-brand-700 dark:text-brand-300">
                              {t.taskKey}
                            </td>
                            <td className="px-4 py-3">
                              <div className="font-semibold text-slate-900 dark:text-slate-100">
                                {t.title}
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400">
                                {t.projectCode}
                                {projectNameById.get(t.projectId)
                                  ? ` — ${projectNameById.get(t.projectId)}`
                                  : ''}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                {formatEnumLabel(t.taskType)}
                              </div>
                              <div className="mt-1">
                                <Badge value={t.priority} />
                              </div>
                            </td>
                            <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                              {t.assigneeName || 'Unassigned'}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-slate-700 dark:text-slate-300">
                              {t.loggedHours}h / {t.estimatedHours ?? '—'}h
                            </td>
                            <td className="px-4 py-3 text-xs">
                              <span
                                className={
                                  overdue
                                    ? 'font-semibold text-rose-700 dark:text-rose-400'
                                    : 'text-slate-600 dark:text-slate-400'
                                }
                              >
                                {formatDate(t.dueDate)}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              {canUpdate ? (
                                <select
                                  aria-label={`Change status of ${t.taskKey}`}
                                  value={t.status}
                                  disabled={updatingTaskId === t.id}
                                  onChange={(e) => {
                                    const nextStatus = e.target.value as TaskStatus;
                                    if (nextStatus !== t.status) {
                                      statusMutation.mutate({ task: t, nextStatus });
                                    }
                                  }}
                                  className="input-field w-36 py-1 text-xs font-semibold"
                                >
                                  {TASK_STATUSES.map((s) => (
                                    <option key={s} value={s}>
                                      {formatEnumLabel(s)}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <Badge value={t.status} />
                              )}
                            </td>
                            {(canUpdate || canManageProjects) && (
                              <td className="px-4 py-3 text-right">
                                <div className="inline-flex items-center gap-1">
                                  {canUpdate && (
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      title="Edit task"
                                      aria-label={`Edit task ${t.taskKey}`}
                                      onClick={() => {
                                        setEditing(t);
                                        setModalOpen(true);
                                      }}
                                    >
                                      <Pencil className="h-3.5 w-3.5" />
                                    </Button>
                                  )}
                                  {canManageProjects && (
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      title="Delete task"
                                      aria-label={`Delete task ${t.taskKey}`}
                                      disabled={deleteMutation.isPending}
                                      className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/60 dark:hover:text-rose-300"
                                      onClick={() => setDeleteTarget(t)}
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                  )}
                                </div>
                              </td>
                            )}
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              <Pagination page={paged.page} onPageChange={setPage} />
            </>
          )}
        </div>
      ) : (
        <Suspense fallback={<SkeletonBlock className="h-80 w-full" />}>
          <KanbanBoard
            tasks={filteredTasks}
            columns={FULL_KANBAN_COLUMNS}
            projectNameById={projectNameById}
            loading={isBoardLoading}
            columnTotals={columnTotals}
            canUpdate={canUpdate}
            canDelete={canManageProjects}
            draggable={canUpdate}
            updatingTaskId={updatingTaskId}
            onStatusChange={(task, nextStatus) =>
              statusMutation.mutate({ task, nextStatus })
            }
            onEdit={(task) => {
              setEditing(task);
              setModalOpen(true);
            }}
            onDelete={(task) => setDeleteTarget(task)}
          />
        </Suspense>
      )}

      {modalOpen && (
        <TaskFormModal
          key={editing ? `edit-${editing.id}` : `new-${selectedProjectId}`}
          open={modalOpen}
          editing={editing}
          defaultProjectId={selectedProjectId || projects[0]?.id || 0}
          projects={projects}
          onClose={() => {
            setModalOpen(false);
            setEditing(null);
          }}
        />
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        title="Delete Task"
        message={`Are you sure you want to delete task ${deleteTarget?.taskKey || ''}?`}
        confirmLabel="Delete Task"
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
