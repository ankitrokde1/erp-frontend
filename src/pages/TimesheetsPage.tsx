import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { projectsApi } from '../api/projects.api';
import { tasksApi } from '../api/tasks.api';
import { timesheetsApi, type LogTimesheetPayload } from '../api/timesheets.api';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorAlert } from '../components/ui/ErrorAlert';
import { FilterMenu, type FilterFieldConfig } from '../components/ui/FilterMenu';
import { FormField } from '../components/ui/FormField';
import { Modal } from '../components/ui/Modal';
import { PageHeader } from '../components/ui/PageHeader';
import { Pagination } from '../components/ui/Pagination';
import { SkeletonTable } from '../components/ui/Skeleton';
import { TabBar } from '../components/ui/TabBar';
import { useToast } from '../context/toastContextValue';
import { Toolbar } from '../components/ui/Toolbar';
import { useAuth } from '../context/authContextValue';
import { useAllPages } from '../hooks/useAllPages';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { useTasksByProjects } from '../hooks/useTasksByProjects';
import type { TimesheetResponse } from '../types/erp';
import { getLocalTodayIso } from '../utils/date';
import { formatDate, parseApiError } from '../utils/format';
import { paginateItems } from '../utils/pagination';

export function TimesheetsPage() {
  const { hasPermission, user } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const canLog = hasPermission('TASK_UPDATE');
  const canManageProject = hasPermission('PROJECT_MANAGE');
  const canReadProjects = hasPermission('PROJECT_READ');

  const [tab, setTab] = useState<'my' | 'project'>('my');
  const [selectedProjectId, setSelectedProjectId] = useState<number>(0);
  const [modalProjectId, setModalProjectId] = useState<number>(0);
  const [billableFilter, setBillableFilter] = useState<'ALL' | 'BILLABLE' | 'NON_BILLABLE'>('ALL');
  const [myProjectFilter, setMyProjectFilter] = useState<number>(0);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 250);
  const [page, setPage] = useState(0);

  const [modalOpen, setModalOpen] = useState(
    () => canLog && searchParams.get('action') === 'log',
  );
  const [editing, setEditing] = useState<TimesheetResponse | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TimesheetResponse | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [form, setForm] = useState<LogTimesheetPayload>({
    taskId: 0,
    workDate: getLocalTodayIso(),
    hoursLogged: 1,
    billable: true,
    workSummary: '',
  });

  const closeModal = () => {
    setModalOpen(false);
    setEditing(null);
    if (searchParams.has('action')) setSearchParams({}, { replace: true });
  };

  const projectsQuery = useAllPages(
    ['projects', 'all-options'],
    (p, s) => projectsApi.list({ page: p, size: s }),
    { enabled: canReadProjects, staleTime: 60_000 },
  );

  const projects = useMemo(() => projectsQuery.data || [], [projectsQuery.data]);
  const allProjectIds = useMemo(() => projects.map((p) => p.id), [projects]);
  const effectiveProjectId = selectedProjectId || projects[0]?.id || 0;

  // Non-PM users see their assigned tasks; PM / Super Admin loads ALL tasks across projects in parallel
  const myTasksQuery = useAllPages(
    ['tasks', 'my', 'all'],
    (p, s) => tasksApi.listMy({ page: p, size: s }),
    { enabled: modalOpen && !canManageProject, staleTime: 60_000 },
  );

  const allTeamTasksQuery = useTasksByProjects(allProjectIds, {
    enabled: modalOpen && canManageProject && allProjectIds.length > 0,
    staleTime: 60_000,
  });

  const myQuery = useAllPages(
    ['timesheets', 'my', 'all'],
    (p, s) => timesheetsApi.listMy({ page: p, size: s }),
    { enabled: tab === 'my', staleTime: 30_000 },
  );

  const projectQuery = useQuery({
    queryKey: ['timesheets', 'project', effectiveProjectId, page],
    queryFn: () => timesheetsApi.listByProject(effectiveProjectId, { page, size: 50 }),
    enabled: tab === 'project' && canManageProject && effectiveProjectId > 0,
    placeholderData: keepPreviousData,
  });

  const saveMutation = useMutation({
    mutationFn: (payload: LogTimesheetPayload) =>
      editing ? timesheetsApi.update(editing.id, payload) : timesheetsApi.log(payload),
    onSuccess: () => {
      showToast(editing ? 'Timesheet updated' : 'Work hours logged', 'success');
      qc.invalidateQueries({ queryKey: ['timesheets'] });
      qc.invalidateQueries({ queryKey: ['tasks'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      setFieldErrors({});
      closeModal();
    },
    onError: (err) => {
      const parsed = parseApiError(err);
      if (parsed.fieldErrors) setFieldErrors(parsed.fieldErrors);
      showToast(parsed.message, 'error');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => timesheetsApi.remove(id),
    onSuccess: () => {
      showToast('Timesheet deleted and task hours rolled back', 'success');
      qc.invalidateQueries({ queryKey: ['timesheets'] });
      qc.invalidateQueries({ queryKey: ['tasks'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      setDeleteTarget(null);
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const openCreate = () => {
    setEditing(null);
    setFieldErrors({});
    const initialPid = tab === 'project' && canManageProject ? effectiveProjectId : 0;
    setModalProjectId(initialPid);
    setForm({
      taskId: 0,
      workDate: getLocalTodayIso(),
      hoursLogged: 1,
      billable: true,
      workSummary: '',
    });
    setModalOpen(true);
  };

  const openEdit = (ts: TimesheetResponse) => {
    setEditing(ts);
    setFieldErrors({});
    setModalProjectId(canManageProject ? ts.projectId : 0);
    setForm({
      taskId: ts.taskId,
      workDate: ts.workDate,
      hoursLogged: ts.hoursLogged,
      billable: ts.billable,
      workSummary: ts.workSummary,
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!form.taskId) errs.taskId = 'Please select a task';
    if (!form.workSummary.trim()) errs.workSummary = 'Work summary is required';
    if (form.hoursLogged < 0.25 || form.hoursLogged > 16) {
      errs.hoursLogged = 'Hours must be between 0.25 and 16.00';
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      showToast(Object.values(errs)[0], 'error');
      return;
    }
    setFieldErrors({});
    saveMutation.mutate({
      ...form,
      workSummary: form.workSummary.trim(),
    });
  };

  const filterEntries = (items: TimesheetResponse[]) => {
    const q = debouncedSearch.trim().toLowerCase();
    return items.filter((ts) => {
      if (billableFilter === 'BILLABLE' && !ts.billable) return false;
      if (billableFilter === 'NON_BILLABLE' && ts.billable) return false;
      if (tab === 'my' && myProjectFilter && ts.projectId !== myProjectFilter) return false;
      if (
        q &&
        !ts.taskKey.toLowerCase().includes(q) &&
        !ts.taskTitle.toLowerCase().includes(q) &&
        !ts.workSummary.toLowerCase().includes(q) &&
        !ts.employeeName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  };

  const myFiltered = filterEntries(myQuery.data || []);
  const myPaged = paginateItems(myFiltered, page, 20);
  const projectFiltered = filterEntries(projectQuery.data?.content || []);

  const rows = tab === 'my' ? myPaged.content : projectFiltered;
  const pageMeta = tab === 'my' ? myPaged.page : projectQuery.data?.page;
  const activeQuery = tab === 'my' ? myQuery : projectQuery;

  const availableModalTasks = useMemo(() => {
    if (!canManageProject) return myTasksQuery.data || [];
    if (modalProjectId > 0) {
      return allTeamTasksQuery.tasksByProject.get(modalProjectId) || [];
    }
    return allTeamTasksQuery.tasks;
  }, [canManageProject, modalProjectId, myTasksQuery.data, allTeamTasksQuery]);

  const tasksLoadingInModal = canManageProject
    ? allTeamTasksQuery.isLoading
    : myTasksQuery.isLoading;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Timesheets"
        subtitle="Log daily task hours (0.25 to 16.00 hrs/day) and track billable project work."
        actions={
          canLog && (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Log Work Hours
            </Button>
          )
        }
      />

      <TabBar
        tabs={[
          { key: 'my', label: 'My Timesheets' },
          { key: 'project', label: 'Project Timesheets', visible: canManageProject },
        ]}
        activeTab={tab}
        onChange={(nextTab) => {
          setTab(nextTab);
          setPage(0);
        }}
        rightSlot={
          tab === 'project' &&
          canManageProject && (
            <select
              aria-label="Select project timesheets"
              value={effectiveProjectId || ''}
              onChange={(e) => {
                setSelectedProjectId(Number(e.target.value));
                setPage(0);
              }}
              className="input-field w-full sm:w-72"
            >
              <option value="">Select project...</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.projectCode} — {p.name}
                </option>
              ))}
            </select>
          )
        }
      />

      <Toolbar
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          if (tab === 'my') setPage(0);
        }}
        searchPlaceholder="Search by task key, title, summary..."
        searchPageOnlyNote={tab === 'project'}
        rightSlot={
          <FilterMenu
            fields={[
              {
                key: 'billable',
                label: 'Work Type',
                pageOnly: tab === 'project',
                options: [
                  { value: 'BILLABLE', label: 'Billable Only' },
                  { value: 'NON_BILLABLE', label: 'Non-Billable Only' },
                ],
              },
              ...(tab === 'my' && canReadProjects
                ? [
                    {
                      key: 'projectId',
                      label: 'Project',
                      options: projects.map((p) => ({
                        value: String(p.id),
                        label: `${p.projectCode} — ${p.name}`,
                      })),
                    } satisfies FilterFieldConfig,
                  ]
                : []),
            ]}
            values={{
              ...(billableFilter !== 'ALL' ? { billable: billableFilter } : {}),
              ...(tab === 'my' && myProjectFilter ? { projectId: String(myProjectFilter) } : {}),
            }}
            onApply={(next) => {
              setBillableFilter((next.billable as 'BILLABLE' | 'NON_BILLABLE') || 'ALL');
              setMyProjectFilter(Number(next.projectId) || 0);
              if (tab === 'my') setPage(0);
            }}
          />
        }
      />

      {activeQuery.isError ? (
        <ErrorAlert
          error={activeQuery.error}
          title="Failed to load timesheets"
          onRetry={() => activeQuery.refetch()}
        />
      ) : (
        <div className="surface-card overflow-hidden">
          {activeQuery.isLoading ? (
            <SkeletonTable rows={6} columns={(tab === 'project' ? 6 : 5) + (canLog ? 1 : 0)} />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="table-head">
                    <tr>
                      <th className="px-4 py-3">Date</th>
                      {tab === 'project' && <th className="px-4 py-3">Employee</th>}
                      <th className="px-4 py-3">Task</th>
                      <th className="px-4 py-3">Hours</th>
                      <th className="px-4 py-3">Billable</th>
                      <th className="px-4 py-3">Work Summary</th>
                      {canLog && <th className="px-4 py-3 text-right">Actions</th>}
                    </tr>
                  </thead>
                  <tbody className="table-divide">
                    {rows.length === 0 ? (
                      <tr>
                        <td colSpan={(tab === 'project' ? 6 : 5) + (canLog ? 1 : 0)}>
                          <EmptyState message="No timesheet entries found." />
                        </td>
                      </tr>
                    ) : (
                      rows.map((ts) => {
                        const canModify =
                          canLog && (canManageProject || ts.employeeId === user?.id);
                        return (
                          <tr key={ts.id} className="table-row-hover">
                            <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                              {formatDate(ts.workDate)}
                            </td>
                            {tab === 'project' && (
                              <td className="px-4 py-3">
                                <div className="font-semibold text-slate-900 dark:text-slate-100">
                                  {ts.employeeName}
                                </div>
                                <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
                                  {ts.employeeCode}
                                </div>
                              </td>
                            )}
                            <td className="px-4 py-3">
                              <div className="font-mono text-xs font-semibold text-brand-700 dark:text-brand-400">
                                {ts.taskKey}
                              </div>
                              <div className="text-slate-900 dark:text-slate-100">
                                {ts.taskTitle}
                              </div>
                            </td>
                            <td className="px-4 py-3 font-mono font-semibold text-slate-900 dark:text-slate-100">
                              {ts.hoursLogged}h
                            </td>
                            <td className="px-4 py-3">
                              <Badge
                                value={ts.billable ? 'ACTIVE' : 'INACTIVE'}
                                label={ts.billable ? 'Billable' : 'Non-Billable'}
                              />
                            </td>
                            <td
                              className="max-w-xs truncate px-4 py-3 text-slate-700 dark:text-slate-300"
                              title={ts.workSummary}
                            >
                              {ts.workSummary}
                            </td>
                            {canLog && (
                              <td className="px-4 py-3 text-right">
                                {canModify && (
                                  <div className="inline-flex items-center gap-1">
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      title="Edit entry"
                                      aria-label={`Edit timesheet entry for ${ts.taskKey}`}
                                      onClick={() => openEdit(ts)}
                                    >
                                      <Pencil className="h-3.5 w-3.5" />
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      title="Delete entry"
                                      aria-label={`Delete timesheet entry for ${ts.taskKey}`}
                                      disabled={deleteMutation.isPending}
                                      className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/60 dark:hover:text-rose-300"
                                      onClick={() => setDeleteTarget(ts)}
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                  </div>
                                )}
                              </td>
                            )}
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              <Pagination page={pageMeta} onPageChange={setPage} />
            </>
          )}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={closeModal}
        title={editing ? 'Update Timesheet Entry' : 'Log Work Hours'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {canManageProject && (
            <FormField label="Project Filter">
              <select
                value={modalProjectId}
                onChange={(e) => {
                  const nextPid = Number(e.target.value);
                  setModalProjectId(nextPid);
                  setForm((prev) => ({ ...prev, taskId: 0 }));
                }}
                className="input-field"
              >
                <option value={0}>
                  All Team Tasks Across Projects ({allTeamTasksQuery.tasks.length})
                </option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.projectCode} — {p.name}
                  </option>
                ))}
              </select>
            </FormField>
          )}

          <FormField label="Task" required error={fieldErrors.taskId}>
            {tasksLoadingInModal ? (
              <div className="input-field animate-pulse text-xs text-slate-400">
                Loading project tasks...
              </div>
            ) : availableModalTasks.length > 0 ? (
              <select
                required
                value={form.taskId || ''}
                onChange={(e) => setForm({ ...form, taskId: Number(e.target.value) })}
                className="input-field"
              >
                <option value="">Select task...</option>
                {availableModalTasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    [{t.projectCode}] {t.taskKey} — {t.title}
                    {t.assigneeName ? ` (${t.assigneeName})` : ' (Unassigned)'}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="number"
                required
                value={form.taskId || ''}
                onChange={(e) => setForm({ ...form, taskId: Number(e.target.value) })}
                placeholder="No tasks in scope — enter Task ID"
                className="input-field"
              />
            )}
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Work Date" required error={fieldErrors.workDate}>
              <input
                type="date"
                required
                value={form.workDate}
                onChange={(e) => setForm({ ...form, workDate: e.target.value })}
                className="input-field"
              />
            </FormField>
            <FormField label="Hours (0.25 – 16.00)" required error={fieldErrors.hoursLogged}>
              <input
                type="number"
                required
                min="0.25"
                max="16"
                step="0.25"
                value={form.hoursLogged}
                onChange={(e) => setForm({ ...form, hoursLogged: Number(e.target.value) })}
                className="input-field"
              />
            </FormField>
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={form.billable ?? true}
              onChange={(e) => setForm({ ...form, billable: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500 dark:border-slate-700"
            />
            Billable hours
          </label>

          <FormField label="Work Summary" required error={fieldErrors.workSummary}>
            <textarea
              rows={3}
              required
              maxLength={1000}
              value={form.workSummary}
              onChange={(e) => setForm({ ...form, workSummary: e.target.value })}
              className="input-field"
            />
          </FormField>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={closeModal}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : editing ? 'Update Entry' : 'Log Hours'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        title="Delete Timesheet Entry"
        message={`Delete timesheet log for ${deleteTarget?.taskKey || ''} (${deleteTarget?.hoursLogged || 0}h)? Task logged hours will be rolled back.`}
        confirmLabel="Delete Entry"
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
