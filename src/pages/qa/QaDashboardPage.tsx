import { Suspense, lazy, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertOctagon,
  ArrowRight,
  Bug,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  ClipboardList,
  Clock,
  FlaskConical,
  LogIn,
  LogOut,
  Plus,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { hrApi } from '../../api/hr.api';
import { leavesApi } from '../../api/leaves.api';
import { projectsApi } from '../../api/projects.api';
import { qaApi } from '../../api/qa.api';
import { tasksApi } from '../../api/tasks.api';
import { timesheetsApi } from '../../api/timesheets.api';
import { QuickLogHoursModal } from '../../components/tasks/QuickLogHoursModal';
import { TaskFormModal } from '../../components/tasks/TaskFormModal';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { FormField } from '../../components/ui/FormField';
import { KpiTile } from '../../components/ui/KpiTile';
import { Modal } from '../../components/ui/Modal';
import { SkeletonBlock, SkeletonChart, SkeletonKpiGrid } from '../../components/ui/Skeleton';
import { TASK_PRIORITIES, TASK_STATUSES, formatEnumLabel } from '../../constants/enums';
import { useAuth } from '../../context/authContextValue';
import { useToast } from '../../context/toastContextValue';
import { useAllPages } from '../../hooks/useAllPages';
import type {
  QaTestCaseStatus,
  TaskPriority,
  TaskResponse,
  TaskStatus,
  WorkMode,
} from '../../types/erp';
import { getLocalTodayIso } from '../../utils/date';
import { formatDate, formatDateTime, parseApiError } from '../../utils/format';

const QaCharts = lazy(() => import('../../components/charts/QaCharts'));

function getTimeGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function QaDashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const todayIso = getLocalTodayIso();
  const currentYear = new Date().getFullYear();

  const [workMode, setWorkMode] = useState<WorkMode>('OFFICE');
  const [bugPriorityFilter, setBugPriorityFilter] = useState<TaskPriority | ''>('');
  const [bugStatusFilter, setBugStatusFilter] = useState<TaskStatus | ''>('');
  const [updatingTaskId, setUpdatingTaskId] = useState<number | null>(null);

  const [bugModalOpen, setBugModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskResponse | null>(null);
  const [logHoursTask, setLogHoursTask] = useState<TaskResponse | null>(null);
  const [tcModalOpen, setTcModalOpen] = useState(false);
  const [tcForm, setTcForm] = useState({ taskId: 0, title: '', description: '' });

  // Real API queries
  const projectsQuery = useAllPages(
    ['projects', 'qa-assigned-all'],
    (p, s) => projectsApi.list({ page: p, size: s }),
    { staleTime: 60_000 },
  );

  const myTasksQuery = useAllPages(
    ['tasks', 'my', 'all'],
    (p, s) => tasksApi.listMy({ page: p, size: s }),
    { staleTime: 30_000 },
  );

  const myTimesheetsQuery = useAllPages(
    ['timesheets', 'my', 'all'],
    (p, s) => timesheetsApi.listMy({ page: p, size: s }),
    { staleTime: 30_000 },
  );

  const myAttQuery = useQuery({
    queryKey: ['hr', 'attendance', 'my', 'recent'],
    queryFn: () => hrApi.listMyAttendance({ page: 0, size: 10 }),
    staleTime: 30_000,
  });

  const myBalanceQuery = useQuery({
    queryKey: ['leaves', 'balance', currentYear],
    queryFn: () => leavesApi.getMyBalance(currentYear),
    staleTime: 60_000,
  });

  const holidaysQuery = useQuery({
    queryKey: ['hr', 'holidays', currentYear],
    queryFn: () => hrApi.listHolidays(currentYear),
    staleTime: 300_000,
  });

  // Live P0 & P1 endpoints replacing previous seed fallbacks
  const teamQueueQuery = useQuery({
    queryKey: ['tasks', 'qa-queue'],
    queryFn: () =>
      tasksApi.listQaQueue({
        status: ['QA_TESTING', 'IN_REVIEW'],
        page: 0,
        size: 20,
      }),
    staleTime: 30_000,
  });

  const testCasesQuery = useQuery({
    queryKey: ['qa', 'test-cases'],
    queryFn: () => qaApi.listTestCases(),
    staleTime: 30_000,
  });

  const createTestCaseMutation = useMutation({
    mutationFn: () =>
      qaApi.createTestCase({
        taskId: tcForm.taskId,
        title: tcForm.title.trim(),
        description: tcForm.description.trim() || undefined,
      }),
    onSuccess: () => {
      showToast('QA test case created.', 'success');
      setTcModalOpen(false);
      setTcForm({ taskId: 0, title: '', description: '' });
      void qc.invalidateQueries({ queryKey: ['qa', 'test-cases'] });
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const updateTestCaseStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: QaTestCaseStatus }) =>
      qaApi.updateStatus(id, status),
    onSuccess: (updated) => {
      showToast(`Test case updated to ${updated.status}.`, 'success');
      void qc.invalidateQueries({ queryKey: ['qa', 'test-cases'] });
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  // Mutations
  const checkInMutation = useMutation({
    mutationFn: () => hrApi.checkIn({ workMode }),
    onSuccess: () => {
      showToast('Checked in successfully', 'success');
      qc.invalidateQueries({ queryKey: ['hr', 'attendance'] });
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const checkOutMutation = useMutation({
    mutationFn: () => hrApi.checkOut({ workMode }),
    onSuccess: () => {
      showToast('Checked out successfully', 'success');
      qc.invalidateQueries({ queryKey: ['hr', 'attendance'] });
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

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
      const key = ['tasks', 'my', 'all'];
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<TaskResponse[]>(key);
      if (prev) {
        qc.setQueryData<TaskResponse[]>(
          key,
          prev.map((t) => (t.id === task.id ? { ...t, status: nextStatus } : t)),
        );
      }
      return { key, prev };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(ctx.key, ctx.prev);
      showToast(parseApiError(err).message, 'error');
    },
    onSuccess: (_res, { task, nextStatus }) => {
      showToast(`${task.taskKey} moved to ${formatEnumLabel(nextStatus)}`, 'success');
      qc.invalidateQueries({ queryKey: ['tasks'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onSettled: () => setUpdatingTaskId(null),
  });

  const projects = useMemo(() => projectsQuery.data || [], [projectsQuery.data]);
  const myTasks = useMemo(() => myTasksQuery.data || [], [myTasksQuery.data]);
  const myTimesheets = useMemo(() => myTimesheetsQuery.data || [], [myTimesheetsQuery.data]);

  const verificationQueue = useMemo(
    () =>
      myTasks.filter((t) => t.status === 'QA_TESTING' || t.status === 'IN_REVIEW'),
    [myTasks],
  );

  const allBugs = useMemo(() => myTasks.filter((t) => t.taskType === 'BUG'), [myTasks]);
  const openBugs = useMemo(() => allBugs.filter((t) => t.status !== 'DONE'), [allBugs]);
  const criticalHighBugs = useMemo(
    () =>
      openBugs.filter((t) => t.priority === 'CRITICAL' || t.priority === 'HIGH').length,
    [openBugs],
  );

  const filteredBugs = useMemo(
    () =>
      allBugs.filter((b) => {
        if (bugPriorityFilter && b.priority !== bugPriorityFilter) return false;
        if (bugStatusFilter && b.status !== bugStatusFilter) return false;
        return true;
      }),
    [allBugs, bugPriorityFilter, bugStatusFilter],
  );

  const totalTestHours = useMemo(
    () =>
      Number(myTimesheets.reduce((sum, ts) => sum + ts.hoursLogged, 0).toFixed(2)),
    [myTimesheets],
  );

  const todayMyAtt = useMemo(
    () => (myAttQuery.data?.content || []).find((a) => a.workDate === todayIso),
    [myAttQuery.data?.content, todayIso],
  );

  const upcomingHolidays = useMemo(
    () =>
      (holidaysQuery.data || [])
        .filter((h) => h.holidayDate >= todayIso)
        .sort((a, b) => a.holidayDate.localeCompare(b.holidayDate))
        .slice(0, 3),
    [holidaysQuery.data, todayIso],
  );

  const testCases = testCasesQuery.data ?? [];
  const qaQueueItems = teamQueueQuery.data?.content ?? [];

  return (
    <div className="flex flex-col gap-5 lg:grid lg:grid-cols-12 lg:items-start">
      {/* 1. Greeting Strip (order-1) */}
      <header className="surface-card order-1 flex flex-wrap items-center justify-between gap-4 border-l-4 border-l-brand-600 p-5 lg:col-span-12">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-700">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>{formatDate(todayIso)}</span>
            <span>•</span>
            <span>QA Verification Workspace</span>
          </div>
          <h1 className="mt-1 font-display text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            {getTimeGreeting()}, {user?.fullName?.split(' ')[0] || 'QA Engineer'}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Verify builds in QA Testing &amp; Review, track defects by severity, and log test hours.
          </p>
        </div>

        <Button
          disabled={projects.length === 0}
          onClick={() => {
            setEditingTask(null);
            setBugModalOpen(true);
          }}
        >
          <Bug className="h-4 w-4" />
          Log Bug
        </Button>
      </header>

      {/* 2. Real KPI Row (order-2) */}
      <section aria-label="QA verification metrics" className="order-2 lg:col-span-12">
        {myTasksQuery.isLoading ? (
          <SkeletonKpiGrid count={4} />
        ) : myTasksQuery.isError ? (
          <ErrorAlert
            error={myTasksQuery.error}
            title="Unable to load QA queue"
            onRetry={() => myTasksQuery.refetch()}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiTile
              label="Verification Queue"
              value={verificationQueue.length}
              sub="QA Testing & In Review tasks assigned"
              icon={ShieldCheck}
              tone="brand"
            />
            <KpiTile
              label="Open Bugs"
              value={openBugs.length}
              sub={`${allBugs.length} total BUG tasks assigned`}
              icon={Bug}
              tone="rose"
            />
            <KpiTile
              label="Critical / High Bugs"
              value={criticalHighBugs}
              sub="High-severity defects awaiting fix/verify"
              icon={AlertOctagon}
              tone={criticalHighBugs > 0 ? 'amber' : 'emerald'}
            />
            <KpiTile
              label="Test Hours Logged"
              value={`${totalTestHours}h`}
              sub={`${myTimesheets.length} logged timesheet entries`}
              icon={Clock}
              tone="emerald"
            />
          </div>
        )}
      </section>

      {/* 3. Main Verification Column (mobile order-3; desktop 8 cols) */}
      <div className="order-3 space-y-5 lg:col-span-8">
        {/* Verification Queue (real QA_TESTING + IN_REVIEW) */}
        <section className="surface-card p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Verification Queue ({verificationQueue.length})
              </h2>
              <p className="text-xs text-slate-500">
                Assigned tasks currently in QA Testing or In Review
              </p>
            </div>
            <Link
              to="/tasks"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
            >
              Open QA board
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {myTasksQuery.isLoading ? (
            <SkeletonBlock className="h-32 w-full" />
          ) : verificationQueue.length === 0 ? (
            <EmptyState
              message="Your Verification Queue is clear."
              description="Backend restricts project task visibility to tasks assigned directly to your account."
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {verificationQueue.map((task) => (
                <div
                  key={task.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-brand-50 px-1.5 py-0.5 font-mono text-[11px] font-bold text-brand-700">
                        {task.taskKey}
                      </span>
                      <Badge value={task.taskType} label={formatEnumLabel(task.taskType)} />
                      <Badge value={task.priority} />
                      <Badge value={task.status} />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTask(task);
                        setBugModalOpen(true);
                      }}
                      className="mt-1 block truncate text-left text-sm font-semibold text-slate-900 hover:text-brand-700 hover:underline"
                    >
                      {task.title}
                    </button>
                    <div className="text-xs text-slate-500">
                      {task.projectCode} • {task.loggedHours}h logged
                      {task.dueDate ? ` • Due ${formatDate(task.dueDate)}` : ''}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      size="sm"
                      disabled={updatingTaskId === task.id}
                      onClick={() =>
                        statusMutation.mutate({ task, nextStatus: 'DONE' })
                      }
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Pass
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={updatingTaskId === task.id}
                      onClick={() =>
                        statusMutation.mutate({ task, nextStatus: 'BLOCKED' })
                      }
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Fail
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setLogHoursTask(task)}
                    >
                      <Clock className="h-3.5 w-3.5" />
                      Log
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Bug Tracker */}
        <section className="surface-card p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Bug Tracker ({filteredBugs.length})
              </h2>
              <p className="text-xs text-slate-500">
                Assigned defects grouped by severity and status
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter bugs by priority"
                value={bugPriorityFilter}
                onChange={(e) => setBugPriorityFilter(e.target.value as TaskPriority | '')}
                className="input-field h-8 w-32 py-1 text-xs"
              >
                <option value="">All Priorities</option>
                {TASK_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter bugs by status"
                value={bugStatusFilter}
                onChange={(e) => setBugStatusFilter(e.target.value as TaskStatus | '')}
                className="input-field h-8 w-36 py-1 text-xs"
              >
                <option value="">All Statuses</option>
                {TASK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {formatEnumLabel(s)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {myTasksQuery.isLoading ? (
            <SkeletonBlock className="h-28 w-full" />
          ) : filteredBugs.length === 0 ? (
            <EmptyState message="No bugs match the selected filters." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="table-head">
                  <tr>
                    <th className="px-3 py-2.5">Key</th>
                    <th className="px-3 py-2.5">Bug Title</th>
                    <th className="px-3 py-2.5">Priority</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="table-divide">
                  {filteredBugs.map((bug) => (
                    <tr key={bug.id} className="table-row-hover">
                      <td className="px-3 py-2.5 font-mono text-xs font-bold text-brand-700">
                        {bug.taskKey}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-slate-900">{bug.title}</div>
                        <div className="text-xs text-slate-500">{bug.projectCode}</div>
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge value={bug.priority} />
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge value={bug.status} />
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <div className="inline-flex gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setEditingTask(bug);
                              setBugModalOpen(true);
                            }}
                          >
                            Inspect
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setLogHoursTask(bug)}
                          >
                            Log
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Bug Charts */}
        <Suspense
          fallback={
            <div className="grid gap-5 lg:grid-cols-2">
              <SkeletonChart />
              <SkeletonChart />
            </div>
          }
        >
          <QaCharts tasks={myTasks} loading={myTasksQuery.isLoading} />
        </Suspense>

        {/* Live Team QA Queue (GET /api/v1/tasks/qa-queue) */}
        <section className="surface-card p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Developers&apos; Tasks Awaiting QA ({qaQueueItems.length})
              </h2>
              <p className="text-xs text-slate-500">
                Accessible project tasks currently in QA Testing or In Review
              </p>
            </div>
          </div>

          {teamQueueQuery.isLoading ? (
            <SkeletonBlock className="h-32 w-full" />
          ) : teamQueueQuery.isError ? (
            <ErrorAlert
              error={teamQueueQuery.error}
              title="Unable to load QA team queue"
              onRetry={() => void teamQueueQuery.refetch()}
            />
          ) : qaQueueItems.length === 0 ? (
            <EmptyState message="No team tasks currently awaiting QA across accessible projects." />
          ) : (
            <div className="divide-y divide-slate-100">
              {qaQueueItems.map((q) => (
                <div
                  key={q.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono font-bold text-slate-800">
                        {q.taskKey}
                      </span>
                      <Badge value={q.priority} />
                      <Badge value={q.status} />
                      {q.sprintName ? (
                        <span className="rounded bg-brand-50 px-1.5 py-0.5 text-[11px] font-medium text-brand-700">
                          {q.sprintName}
                        </span>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTask(q);
                        setBugModalOpen(true);
                      }}
                      className="mt-1 block text-left text-sm font-semibold text-slate-900 hover:text-brand-700 hover:underline"
                    >
                      {q.title}
                    </button>
                    <div className="text-slate-500">
                      {q.projectCode} • Assignee: {q.assigneeName ?? 'Unassigned'}
                      {q.dueDate ? ` • Due ${formatDate(q.dueDate)}` : ''}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      size="sm"
                      disabled={updatingTaskId === q.id}
                      onClick={() => statusMutation.mutate({ task: q, nextStatus: 'DONE' })}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Pass
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={updatingTaskId === q.id}
                      onClick={() => statusMutation.mutate({ task: q, nextStatus: 'BLOCKED' })}
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Fail
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Live QA Test Cases Checklist (GET /api/v1/qa/test-cases) */}
        <section className="surface-card p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FlaskConical className="h-4 w-4 text-brand-700" />
              <h2 className="font-display text-base font-bold text-slate-900">
                Test Run Checklist ({testCases.length})
              </h2>
            </div>
            <Button
              size="sm"
              variant="secondary"
              disabled={myTasks.length === 0 && qaQueueItems.length === 0}
              onClick={() => {
                const defaultTaskId = qaQueueItems[0]?.id ?? myTasks[0]?.id ?? 0;
                setTcForm({ taskId: defaultTaskId, title: '', description: '' });
                setTcModalOpen(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Test Case
            </Button>
          </div>

          {testCasesQuery.isLoading ? (
            <SkeletonBlock className="h-28 w-full" />
          ) : testCasesQuery.isError ? (
            <ErrorAlert
              error={testCasesQuery.error}
              title="Unable to load QA test cases"
              onRetry={() => void testCasesQuery.refetch()}
            />
          ) : testCases.length === 0 ? (
            <EmptyState message="No QA test cases created yet." />
          ) : (
            <div className="divide-y divide-slate-100">
              {testCases.map((tc) => {
                const statusOrder: QaTestCaseStatus[] = ['PENDING', 'PASSED', 'FAILED'];
                const nextStatus =
                  statusOrder[(statusOrder.indexOf(tc.status) + 1) % statusOrder.length];
                return (
                  <div
                    key={tc.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono font-bold text-brand-700">TC-{tc.id}</span>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                          {tc.taskKey}
                        </span>
                      </div>
                      <div className="mt-1 font-semibold text-slate-900">{tc.title}</div>
                      {tc.description ? (
                        <p className="mt-0.5 line-clamp-1 text-slate-500">{tc.description}</p>
                      ) : null}
                      <div className="text-slate-400">
                        {tc.executedByName ? `Run by ${tc.executedByName} • ` : ''}
                        {tc.executedAt
                          ? formatDateTime(tc.executedAt)
                          : `Created ${formatDateTime(tc.createdAt)}`}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={updateTestCaseStatusMutation.isPending}
                      onClick={() =>
                        updateTestCaseStatusMutation.mutate({ id: tc.id, status: nextStatus })
                      }
                      className={`rounded-full border px-3 py-1 text-[11px] font-bold transition disabled:opacity-50 ${
                        tc.status === 'PASSED'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : tc.status === 'FAILED'
                            ? 'border-rose-200 bg-rose-50 text-rose-800'
                            : 'border-amber-200 bg-amber-50 text-amber-800'
                      }`}
                    >
                      {tc.status}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* 4. Quick Actions + Side Rail (mobile order-4..5; desktop right 4 cols) */}
      <aside className="order-4 space-y-5 lg:col-span-4">
        <section className="surface-card p-5">
          <h2 className="mb-3 font-display text-sm font-bold text-slate-900">Quick Actions</h2>
          <div className="grid grid-cols-2 gap-2">
            <Button
              size="sm"
              className="justify-start"
              disabled={projects.length === 0}
              onClick={() => {
                setEditingTask(null);
                setBugModalOpen(true);
              }}
            >
              <Bug className="h-3.5 w-3.5" />
              Log Bug
            </Button>
            <Button
              size="sm"
              variant="secondary"
              className="justify-start"
              onClick={() => navigate('/timesheets?action=log')}
            >
              <Clock className="h-3.5 w-3.5" />
              Log Hours
            </Button>
            <Button
              size="sm"
              variant="secondary"
              className="justify-start"
              onClick={() => navigate('/tasks')}
            >
              <ClipboardList className="h-3.5 w-3.5" />
              Task Board
            </Button>
            <Button
              size="sm"
              variant="secondary"
              className="justify-start"
              onClick={() => navigate('/leaves')}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              Apply Leave
            </Button>
          </div>
        </section>

        {/* Check-In + Leave Balance */}
        <section className="surface-card p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-slate-900">
              Shift &amp; Leave ({currentYear})
            </h2>
            <Link to="/attendance" className="text-xs font-semibold text-brand-700 hover:underline">
              Attendance
            </Link>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
              <div className="text-[10px] font-bold uppercase text-slate-500">Leave Available</div>
              <div className="font-display text-lg font-bold text-slate-900">
                {myBalanceQuery.data?.availableDays ?? 0}d
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
              <div className="text-[10px] font-bold uppercase text-slate-500">Today Status</div>
              <div className="mt-1">
                {todayMyAtt ? (
                  <Badge value={todayMyAtt.status} />
                ) : (
                  <span className="text-xs font-semibold text-slate-500">Not Checked In</span>
                )}
              </div>
            </div>
          </div>

          <div className="mt-3 flex items-center gap-2">
            <select
              aria-label="Work mode for check-in"
              value={workMode}
              onChange={(e) => setWorkMode(e.target.value as WorkMode)}
              className="input-field h-8 w-28 py-1 text-xs"
            >
              <option value="OFFICE">Office</option>
              <option value="WFH">WFH</option>
              <option value="HYBRID">Hybrid</option>
            </select>
            {!todayMyAtt?.checkInAt ? (
              <Button
                size="sm"
                className="flex-1"
                disabled={checkInMutation.isPending}
                onClick={() => checkInMutation.mutate()}
              >
                <LogIn className="h-3.5 w-3.5" />
                Check In
              </Button>
            ) : !todayMyAtt?.checkOutAt ? (
              <Button
                size="sm"
                variant="secondary"
                className="flex-1"
                disabled={checkOutMutation.isPending}
                onClick={() => checkOutMutation.mutate()}
              >
                <LogOut className="h-3.5 w-3.5" />
                Check Out
              </Button>
            ) : (
              <span className="text-xs font-semibold text-emerald-700">Shift logged</span>
            )}
          </div>
        </section>

        {/* Holidays */}
        <section className="surface-card p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarRange className="h-4 w-4 text-brand-700" />
              <h2 className="font-display text-sm font-bold text-slate-900">Upcoming Holidays</h2>
            </div>
            <Link to="/holidays" className="text-xs font-semibold text-brand-700 hover:underline">
              All
            </Link>
          </div>
          {upcomingHolidays.length === 0 ? (
            <p className="text-xs text-slate-500">No upcoming holidays remaining.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-xs">
              {upcomingHolidays.map((h) => (
                <li key={h.id} className="flex items-center justify-between py-2 first:pt-0 last:pb-0">
                  <span className="truncate font-semibold text-slate-800">{h.name}</span>
                  <span className="font-mono text-slate-500">{formatDate(h.holidayDate)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </aside>

      {bugModalOpen && (
        <TaskFormModal
          key={editingTask ? `qa-edit-${editingTask.id}` : 'qa-create-bug'}
          open={bugModalOpen}
          editing={editingTask}
          defaultProjectId={projects[0]?.id || 0}
          defaultTaskType="BUG"
          defaultPriority="HIGH"
          projects={projects}
          onClose={() => {
            setBugModalOpen(false);
            setEditingTask(null);
          }}
        />
      )}

      {logHoursTask && (
        <QuickLogHoursModal
          key={`qa-log-${logHoursTask.id}`}
          open={!!logHoursTask}
          task={logHoursTask}
          onClose={() => setLogHoursTask(null)}
        />
      )}

      <Modal
        open={tcModalOpen}
        onClose={() => setTcModalOpen(false)}
        title="Add QA Test Case"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!tcForm.taskId || !tcForm.title.trim()) return;
            createTestCaseMutation.mutate();
          }}
          className="space-y-4"
        >
          <FormField label="Linked Task" required>
            <select
              value={tcForm.taskId}
              onChange={(e) => setTcForm((f) => ({ ...f, taskId: Number(e.target.value) }))}
              className="input-field"
              required
            >
              <option value={0}>Select task...</option>
              {Array.from(
                new Map([...qaQueueItems, ...myTasks].map((t) => [t.id, t])).values(),
              ).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.taskKey} — {t.title}
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="Test Case Title" required>
            <input
              type="text"
              required
              maxLength={200}
              value={tcForm.title}
              onChange={(e) => setTcForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="Verify duplicate scan debounce ignores quick repeat..."
              className="input-field"
            />
          </FormField>
          <FormField label="Expected Verification Notes">
            <textarea
              rows={3}
              maxLength={1000}
              value={tcForm.description}
              onChange={(e) => setTcForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Optional acceptance criteria or test steps..."
              className="input-field"
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setTcModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={createTestCaseMutation.isPending || !tcForm.taskId || !tcForm.title.trim()}
            >
              {createTestCaseMutation.isPending ? 'Saving...' : 'Create Test Case'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
