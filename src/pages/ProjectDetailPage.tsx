import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  CheckSquare,
  Clock,
  Download,
  FileText,
  IndianRupee,
  ListTodo,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { invoicesApi } from '../api/invoices.api';
import { projectsApi } from '../api/projects.api';
import { tasksApi } from '../api/tasks.api';
import { timesheetsApi } from '../api/timesheets.api';
import { ProjectFormModal } from '../components/projects/ProjectFormModal';
import { TaskFormModal } from '../components/tasks/TaskFormModal';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorAlert } from '../components/ui/ErrorAlert';
import { KpiTile } from '../components/ui/KpiTile';
import { PageHeader } from '../components/ui/PageHeader';
import { Pagination } from '../components/ui/Pagination';
import { ProgressBar } from '../components/ui/ProgressBar';
import { SkeletonBlock, SkeletonKpiGrid, SkeletonTable } from '../components/ui/Skeleton';
import { TabBar } from '../components/ui/TabBar';
import { useToast } from '../context/toastContextValue';
import { formatEnumLabel } from '../constants/enums';
import { useAuth } from '../context/authContextValue';
import { useAllPages } from '../hooks/useAllPages';
import type { TaskResponse } from '../types/erp';
import { formatCurrency, formatDate, parseApiError } from '../utils/format';
import { paginateItems } from '../utils/pagination';

export default function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const projectId = Number(id);
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();

  const canManageProject = hasPermission('PROJECT_MANAGE');
  const canUpdateTask = hasPermission('TASK_UPDATE');
  const canViewBilling = canManageProject || hasPermission('BILLING_READ');

  const [tab, setTab] = useState<'tasks' | 'timesheets' | 'billing'>('tasks');
  const [taskPage, setTaskPage] = useState(0);
  const [tsPage, setTsPage] = useState(0);
  const [invPage, setInvPage] = useState(0);

  const [editOpen, setEditOpen] = useState(false);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskResponse | null>(null);
  const [deleteTaskTarget, setDeleteTaskTarget] = useState<TaskResponse | null>(null);

  const projectQuery = useQuery({
    queryKey: ['projects', 'detail', projectId],
    queryFn: () => projectsApi.getById(projectId),
    enabled: Number.isFinite(projectId) && projectId > 0,
  });

  const tasksQuery = useAllPages(
    ['tasks', 'project-all', projectId],
    (p, s) => tasksApi.listByProject(projectId, { page: p, size: s }),
    { enabled: Number.isFinite(projectId) && projectId > 0, staleTime: 60_000 },
  );

  const timesheetsQuery = useAllPages(
    ['timesheets', 'project-all', projectId],
    (p, s) => timesheetsApi.listByProject(projectId, { page: p, size: s }),
    {
      enabled: Number.isFinite(projectId) && projectId > 0 && canManageProject,
      staleTime: 60_000,
    },
  );

  const invoicesQuery = useAllPages(
    ['invoices', 'by-project-all', projectId],
    (p, s) => invoicesApi.listByProject(projectId, { page: p, size: s }),
    {
      enabled: Number.isFinite(projectId) && projectId > 0 && canViewBilling,
      staleTime: 60_000,
    },
  );

  const deleteTaskMutation = useMutation({
    mutationFn: (taskId: number) => tasksApi.remove(taskId),
    onSuccess: () => {
      showToast('Task deleted', 'success');
      qc.invalidateQueries({ queryKey: ['tasks'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      setDeleteTaskTarget(null);
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const tasks = useMemo(() => tasksQuery.data || [], [tasksQuery.data]);
  const timesheets = useMemo(() => timesheetsQuery.data || [], [timesheetsQuery.data]);
  const invoices = useMemo(() => invoicesQuery.data || [], [invoicesQuery.data]);

  const doneCount = useMemo(() => tasks.filter((t) => t.status === 'DONE').length, [tasks]);
  const totalEstimatedHours = useMemo(
    () => tasks.reduce((s, t) => s + (t.estimatedHours ?? 0), 0),
    [tasks],
  );
  const totalTaskLoggedHours = useMemo(
    () => tasks.reduce((s, t) => s + (t.loggedHours ?? 0), 0),
    [tasks],
  );
  const billableHours = useMemo(
    () => timesheets.filter((ts) => ts.billable).reduce((s, ts) => s + ts.hoursLogged, 0),
    [timesheets],
  );
  const totalTsHours = useMemo(
    () => timesheets.reduce((s, ts) => s + ts.hoursLogged, 0),
    [timesheets],
  );

  const pagedTasks = paginateItems(tasks, taskPage, 15);
  const pagedTimesheets = paginateItems(timesheets, tsPage, 15);
  const pagedInvoices = paginateItems(invoices, invPage, 15);

  if (projectQuery.isLoading) {
    return (
      <div className="space-y-5">
        <SkeletonBlock className="h-14 w-80" />
        <SkeletonKpiGrid count={4} />
        <SkeletonTable rows={6} columns={5} />
      </div>
    );
  }

  if (projectQuery.isError || !projectQuery.data) {
    return (
      <div className="space-y-4">
        <Link
          to="/projects"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Projects
        </Link>
        <ErrorAlert
          error={projectQuery.error}
          title="Unable to load project"
          onRetry={() => projectQuery.refetch()}
        />
      </div>
    );
  }

  const project = projectQuery.data;
  const budget = project.budgetAmount ?? 0;
  const invoiced = project.invoicedAmount ?? 0;
  const paid = project.paidAmount ?? 0;
  const remaining = budget > 0 ? Math.max(0, budget - paid) : 0;

  return (
    <div className="space-y-5">
      <div>
        <Link
          to="/projects"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Projects
        </Link>
      </div>

      <PageHeader
        title={`${project.projectCode} — ${project.name}`}
        subtitle={`Client: ${project.clientName} • PM: ${project.projectManagerName} • ${formatEnumLabel(project.billingType)}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge value={project.status} />
            {canManageProject && (
              <Button variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
                <Pencil className="h-3.5 w-3.5" />
                Edit Project
              </Button>
            )}
            {canUpdateTask && (
              <Button
                size="sm"
                onClick={() => {
                  setEditingTask(null);
                  setTaskModalOpen(true);
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                Add Task
              </Button>
            )}
          </div>
        }
      />

      {project.description && (
        <div className="surface-card p-4 text-sm text-slate-600 dark:text-slate-300">
          {project.description}
          <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-500 dark:text-slate-400">
            <span>Start: {formatDate(project.startDate)}</span>
            <span>Target End: {formatDate(project.targetEndDate)}</span>
          </div>
        </div>
      )}

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiTile
          label="Tasks Progress"
          value={`${doneCount} / ${tasks.length}`}
          sub={
            tasks.length > 0
              ? `${Math.round((doneCount / tasks.length) * 100)}% completed`
              : 'No tasks yet'
          }
          icon={CheckSquare}
          tone="brand"
          loading={tasksQuery.isLoading}
        />
        <KpiTile
          label="Task Hours"
          value={`${Number(totalTaskLoggedHours.toFixed(2))}h`}
          sub={`Est. ${Number(totalEstimatedHours.toFixed(2))}h planned`}
          icon={Clock}
          tone="accent"
          loading={tasksQuery.isLoading}
        />
        {canViewBilling ? (
          <>
            <KpiTile
              label="Budget & Paid"
              value={formatCurrency(paid, project.currency)}
              sub={
                budget > 0
                  ? `of ${formatCurrency(budget, project.currency)} budget`
                  : 'No fixed budget set'
              }
              icon={IndianRupee}
              tone="emerald"
            />
            <KpiTile
              label="Invoiced / Remaining"
              value={formatCurrency(invoiced, project.currency)}
              sub={
                budget > 0
                  ? `${formatCurrency(remaining, project.currency)} budget remaining`
                  : `${invoices.length} invoice(s)`
              }
              icon={FileText}
              tone="slate"
              loading={invoicesQuery.isLoading}
            />
          </>
        ) : (
          <KpiTile
            label="Open Tasks"
            value={tasks.length - doneCount}
            sub="Active sprint items assigned to you"
            icon={ListTodo}
            tone="slate"
            loading={tasksQuery.isLoading}
          />
        )}
      </div>

      {canViewBilling && budget > 0 && (
        <div className="surface-card grid gap-4 p-4 sm:grid-cols-2">
          <ProgressBar
            value={paid}
            max={budget}
            tone="emerald"
            label={`Paid vs Budget (${formatCurrency(paid, project.currency)} / ${formatCurrency(budget, project.currency)})`}
            showPercent
          />
          <ProgressBar
            value={invoiced}
            max={budget}
            tone="brand"
            label={`Invoiced vs Budget (${formatCurrency(invoiced, project.currency)} / ${formatCurrency(budget, project.currency)})`}
            showPercent
          />
        </div>
      )}

      <TabBar
        tabs={[
          { key: 'tasks', label: `Tasks (${tasks.length})` },
          {
            key: 'timesheets',
            label: `Hours & Timesheets (${timesheets.length})`,
            visible: canManageProject,
          },
          {
            key: 'billing',
            label: `Invoices (${invoices.length})`,
            visible: canViewBilling,
          },
        ]}
        activeTab={tab}
        onChange={setTab}
        rightSlot={
          <Link
            to="/tasks"
            className="text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300"
          >
            Open Kanban Board →
          </Link>
        }
      />

      {tab === 'tasks' && (
        <div className="surface-card overflow-hidden">
          {tasksQuery.isLoading ? (
            <SkeletonTable rows={5} columns={6} />
          ) : tasksQuery.isError ? (
            <ErrorAlert
              error={tasksQuery.error}
              title="Failed to load project tasks"
              onRetry={() => tasksQuery.refetch()}
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="table-head">
                    <tr>
                      <th className="px-4 py-3">Key</th>
                      <th className="px-4 py-3">Title</th>
                      <th className="px-4 py-3">Assignee</th>
                      <th className="px-4 py-3">Priority</th>
                      <th className="px-4 py-3">Hours</th>
                      <th className="px-4 py-3">Due</th>
                      <th className="px-4 py-3">Status</th>
                      {(canUpdateTask || canManageProject) && (
                        <th className="px-4 py-3 text-right">Actions</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="table-divide">
                    {pagedTasks.content.length === 0 ? (
                      <tr>
                        <td colSpan={canUpdateTask || canManageProject ? 8 : 7}>
                          <EmptyState message="No tasks created for this project yet." />
                        </td>
                      </tr>
                    ) : (
                      pagedTasks.content.map((t) => (
                        <tr key={t.id} className="table-row-hover">
                          <td className="px-4 py-3 font-mono text-xs font-semibold text-brand-700 dark:text-brand-300">
                            {t.taskKey}
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {t.title}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              {formatEnumLabel(t.taskType)}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                            {t.assigneeName || 'Unassigned'}
                          </td>
                          <td className="px-4 py-3">
                            <Badge value={t.priority} />
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-700 dark:text-slate-300">
                            {t.loggedHours}h / {t.estimatedHours ?? '—'}h
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                            {formatDate(t.dueDate)}
                          </td>
                          <td className="px-4 py-3">
                            <Badge value={t.status} />
                          </td>
                          {(canUpdateTask || canManageProject) && (
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex gap-1">
                                {canUpdateTask && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    aria-label={`Edit ${t.taskKey}`}
                                    onClick={() => {
                                      setEditingTask(t);
                                      setTaskModalOpen(true);
                                    }}
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </Button>
                                )}
                                {canManageProject && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    aria-label={`Delete ${t.taskKey}`}
                                    disabled={deleteTaskMutation.isPending}
                                    className="text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50"
                                    onClick={() => setDeleteTaskTarget(t)}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                )}
                              </div>
                            </td>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <Pagination page={pagedTasks.page} onPageChange={setTaskPage} />
            </>
          )}
        </div>
      )}

      {tab === 'timesheets' && canManageProject && (
        <div className="space-y-4">
          <div className="surface-card flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
            <div className="flex flex-wrap gap-4">
              <span>
                Total Logged:{' '}
                <strong className="text-slate-900 dark:text-white">
                  {Number(totalTsHours.toFixed(2))}h
                </strong>
              </span>
              <span>
                Billable:{' '}
                <strong className="text-emerald-700 dark:text-emerald-400">
                  {Number(billableHours.toFixed(2))}h
                </strong>
              </span>
              <span>
                Non-Billable:{' '}
                <strong className="text-slate-700 dark:text-slate-300">
                  {Number(Math.max(0, totalTsHours - billableHours).toFixed(2))}h
                </strong>
              </span>
            </div>
            <Link
              to="/timesheets?action=log"
              className="font-semibold text-brand-700 hover:underline dark:text-brand-300"
            >
              Log Team Hours →
            </Link>
          </div>

          <div className="surface-card overflow-hidden">
            {timesheetsQuery.isLoading ? (
              <SkeletonTable rows={5} columns={5} />
            ) : timesheetsQuery.isError ? (
              <ErrorAlert
                error={timesheetsQuery.error}
                title="Failed to load project timesheets"
                onRetry={() => timesheetsQuery.refetch()}
              />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="table-head">
                      <tr>
                        <th className="px-4 py-3">Date</th>
                        <th className="px-4 py-3">Employee</th>
                        <th className="px-4 py-3">Task</th>
                        <th className="px-4 py-3">Hours</th>
                        <th className="px-4 py-3">Type</th>
                        <th className="px-4 py-3">Summary</th>
                      </tr>
                    </thead>
                    <tbody className="table-divide">
                      {pagedTimesheets.content.length === 0 ? (
                        <tr>
                          <td colSpan={6}>
                            <EmptyState message="No timesheets logged on this project yet." />
                          </td>
                        </tr>
                      ) : (
                        pagedTimesheets.content.map((ts) => (
                          <tr key={ts.id} className="table-row-hover">
                            <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                              {formatDate(ts.workDate)}
                            </td>
                            <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                              {ts.employeeName}
                            </td>
                            <td className="px-4 py-3">
                              <span className="font-mono text-xs font-semibold text-brand-700 dark:text-brand-300">
                                {ts.taskKey}
                              </span>{' '}
                              <span className="text-slate-700 dark:text-slate-300">
                                {ts.taskTitle}
                              </span>
                            </td>
                            <td className="px-4 py-3 font-mono font-semibold text-slate-900 dark:text-white">
                              {ts.hoursLogged}h
                            </td>
                            <td className="px-4 py-3">
                              <Badge
                                value={ts.billable ? 'ACTIVE' : 'INACTIVE'}
                                label={ts.billable ? 'Billable' : 'Non-Billable'}
                              />
                            </td>
                            <td className="max-w-xs truncate px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                              {ts.workSummary}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
                <Pagination page={pagedTimesheets.page} onPageChange={setTsPage} />
              </>
            )}
          </div>
        </div>
      )}

      {tab === 'billing' && canViewBilling && (
        <div className="surface-card overflow-hidden">
          {invoicesQuery.isLoading ? (
            <SkeletonTable rows={5} columns={6} />
          ) : invoicesQuery.isError ? (
            <ErrorAlert
              error={invoicesQuery.error}
              title="Failed to load project invoices"
              onRetry={() => invoicesQuery.refetch()}
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="table-head">
                    <tr>
                      <th className="px-4 py-3">Invoice #</th>
                      <th className="px-4 py-3">Issue / Due</th>
                      <th className="px-4 py-3">Total</th>
                      <th className="px-4 py-3">Paid</th>
                      <th className="px-4 py-3">Balance Due</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">PDF</th>
                    </tr>
                  </thead>
                  <tbody className="table-divide">
                    {pagedInvoices.content.length === 0 ? (
                      <tr>
                        <td colSpan={7}>
                          <EmptyState message="No invoices raised for this project yet." />
                        </td>
                      </tr>
                    ) : (
                      pagedInvoices.content.map((inv) => (
                        <tr key={inv.id} className="table-row-hover">
                          <td className="px-4 py-3 font-mono font-semibold text-brand-700 dark:text-brand-300">
                            {inv.invoiceNumber}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                            <div>Issue: {formatDate(inv.issueDate)}</div>
                            <div>Due: {formatDate(inv.dueDate)}</div>
                          </td>
                          <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                            {formatCurrency(inv.totalAmount, inv.currency)}
                          </td>
                          <td className="px-4 py-3 text-emerald-700 dark:text-emerald-400">
                            {formatCurrency(inv.amountPaid, inv.currency)}
                          </td>
                          <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                            {formatCurrency(inv.balanceDue, inv.currency)}
                          </td>
                          <td className="px-4 py-3">
                            <Badge value={inv.status} />
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Download PDF for ${inv.invoiceNumber}`}
                              onClick={() =>
                                invoicesApi
                                  .downloadPdf(inv.id, inv.invoiceNumber)
                                  .catch((err) => showToast(parseApiError(err).message, 'error'))
                              }
                            >
                              <Download className="h-3.5 w-3.5" />
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <Pagination page={pagedInvoices.page} onPageChange={setInvPage} />
            </>
          )}
        </div>
      )}

      {editOpen && (
        <ProjectFormModal
          key={`edit-proj-${project.id}`}
          open={editOpen}
          editing={project}
          onClose={() => setEditOpen(false)}
        />
      )}

      {taskModalOpen && (
        <TaskFormModal
          key={editingTask ? `edit-task-${editingTask.id}` : `new-task-${project.id}`}
          open={taskModalOpen}
          editing={editingTask}
          defaultProjectId={project.id}
          projects={[project]}
          onClose={() => {
            setTaskModalOpen(false);
            setEditingTask(null);
          }}
        />
      )}

      <ConfirmDialog
        open={!!deleteTaskTarget}
        onClose={() => setDeleteTaskTarget(null)}
        onConfirm={() => deleteTaskTarget && deleteTaskMutation.mutate(deleteTaskTarget.id)}
        title="Delete Task"
        message={`Are you sure you want to delete task ${deleteTaskTarget?.taskKey || ''}?`}
        confirmLabel="Delete Task"
        loading={deleteTaskMutation.isPending}
      />
    </div>
  );
}
