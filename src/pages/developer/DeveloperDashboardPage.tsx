import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  Clock,
  Flame,
  FolderKanban,
  ListTodo,
  LogIn,
  LogOut,
  Megaphone,
  Pin,
  Plus,
  Users,
} from 'lucide-react';
import { dashboardApi } from '../../api/dashboard.api';
import { hrApi } from '../../api/hr.api';
import { leavesApi } from '../../api/leaves.api';
import { meetingsApi } from '../../api/meetings.api';
import { projectsApi } from '../../api/projects.api';
import { tasksApi } from '../../api/tasks.api';
import { timesheetsApi } from '../../api/timesheets.api';
import { QuickLogHoursModal } from '../../components/tasks/QuickLogHoursModal';
import { TaskFormModal } from '../../components/tasks/TaskFormModal';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { KpiTile } from '../../components/ui/KpiTile';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { SkeletonBlock, SkeletonChart, SkeletonKpiGrid } from '../../components/ui/Skeleton';
import { FULL_KANBAN_COLUMNS } from '../../constants/kanban';
import { formatEnumLabel } from '../../constants/enums';
import { useAuth } from '../../context/authContextValue';
import { useToast } from '../../context/toastContextValue';
import { useAllPages } from '../../hooks/useAllPages';
import type { TaskResponse, TaskStatus, WorkMode } from '../../types/erp';
import { addDaysIso, getLocalTodayIso } from '../../utils/date';
import { formatDate, formatDateTime, parseApiError } from '../../utils/format';

const DeveloperCharts = lazy(() => import('../../components/charts/DeveloperCharts'));
const KanbanBoard = lazy(() =>
  import('../../components/tasks/KanbanBoard').then((m) => ({ default: m.KanbanBoard })),
);

function formatElapsedSince(isoTimestamp: string | null, nowMs: number): string {
  if (!isoTimestamp) return '0h 0m';
  const startMs = new Date(isoTimestamp).getTime();
  if (Number.isNaN(startMs)) return '0h 0m';
  const totalMinutes = Math.max(0, Math.floor((nowMs - startMs) / 60000));
  return `${Math.floor(totalMinutes / 60)}h ${totalMinutes % 60}m`;
}

function getTimeGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function DeveloperDashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const todayIso = getLocalTodayIso();
  const threeDaysIso = addDaysIso(todayIso, 3);
  const weekAgoIso = addDaysIso(todayIso, -6);
  const currentYear = new Date().getFullYear();

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [workMode, setWorkMode] = useState<WorkMode>('OFFICE');
  const [updatingTaskId, setUpdatingTaskId] = useState<number | null>(null);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskResponse | null>(null);
  const [logHoursTask, setLogHoursTask] = useState<TaskResponse | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  // Complete real queries
  const summaryQuery = useQuery({
    queryKey: ['dashboard', 'summary'],
    queryFn: dashboardApi.getSummary,
    staleTime: 30_000,
  });

  const projectsQuery = useAllPages(
    ['projects', 'my-assigned-all'],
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

  const announcementsQuery = useQuery({
    queryKey: ['hr', 'announcements'],
    queryFn: hrApi.listAnnouncements,
    staleTime: 120_000,
  });

  const meetingsQuery = useQuery({
    queryKey: ['meetings', 'upcoming'],
    queryFn: () => meetingsApi.listUpcoming(),
    staleTime: 60_000,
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

  const taskStatusMutation = useMutation({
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

  // Derived data from COMPLETE API lists
  const projects = useMemo(() => projectsQuery.data || [], [projectsQuery.data]);
  const myTasks = useMemo(() => myTasksQuery.data || [], [myTasksQuery.data]);
  const myTimesheets = useMemo(() => myTimesheetsQuery.data || [], [myTimesheetsQuery.data]);
  const projectNameById = useMemo(
    () => new Map(projects.map((p) => [p.id, p.name])),
    [projects],
  );

  const todayMyAtt = useMemo(
    () => (myAttQuery.data?.content || []).find((a) => a.workDate === todayIso),
    [myAttQuery.data?.content, todayIso],
  );

  const todayHoursLogged = useMemo(
    () =>
      Number(
        myTimesheets
          .filter((ts) => ts.workDate === todayIso)
          .reduce((s, ts) => s + ts.hoursLogged, 0)
          .toFixed(2),
      ),
    [myTimesheets, todayIso],
  );

  const weekHoursLogged = useMemo(
    () =>
      Number(
        myTimesheets
          .filter((ts) => ts.workDate >= weekAgoIso && ts.workDate <= todayIso)
          .reduce((s, ts) => s + ts.hoursLogged, 0)
          .toFixed(2),
      ),
    [myTimesheets, weekAgoIso, todayIso],
  );

  const openTasksCount = useMemo(
    () =>
      myTasks.filter(
        (t) =>
          t.status === 'TODO' ||
          t.status === 'IN_PROGRESS' ||
          t.status === 'IN_REVIEW' ||
          t.status === 'QA_TESTING',
      ).length,
    [myTasks],
  );

  const blockedTasksCount = useMemo(
    () => myTasks.filter((t) => t.status === 'BLOCKED').length,
    [myTasks],
  );

  const priorityQueue = useMemo(() => {
    const rankPriority: Record<TaskResponse['priority'], number> = {
      CRITICAL: 0,
      HIGH: 1,
      MEDIUM: 2,
      LOW: 3,
    };
    return myTasks
      .filter((t) => {
        if (t.status === 'DONE') return false;
        const isHigh = t.priority === 'CRITICAL' || t.priority === 'HIGH';
        const isBlocked = t.status === 'BLOCKED';
        const isDueSoon = Boolean(t.dueDate && t.dueDate <= threeDaysIso);
        return isBlocked || isHigh || isDueSoon;
      })
      .sort((a, b) => {
        if (a.status === 'BLOCKED' && b.status !== 'BLOCKED') return -1;
        if (b.status === 'BLOCKED' && a.status !== 'BLOCKED') return 1;
        const pr = rankPriority[a.priority] - rankPriority[b.priority];
        if (pr !== 0) return pr;
        return (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31');
      });
  }, [myTasks, threeDaysIso]);

  const pinnedAnnouncements = useMemo(
    () => (announcementsQuery.data || []).filter((a) => a.pinned).slice(0, 3),
    [announcementsQuery.data],
  );

  const upcomingHolidays = useMemo(
    () =>
      (holidaysQuery.data || [])
        .filter((h) => h.holidayDate >= todayIso)
        .sort((a, b) => a.holidayDate.localeCompare(b.holidayDate))
        .slice(0, 4),
    [holidaysQuery.data, todayIso],
  );

  const isCheckedInActive = Boolean(todayMyAtt?.checkInAt && !todayMyAtt?.checkOutAt);

  return (
    <div className="flex flex-col gap-5 lg:grid lg:grid-cols-12 lg:items-start">
      {/* 1. Greeting + Today Focus Strip (order-1) */}
      <header className="surface-card order-1 flex flex-col gap-4 border-l-4 border-l-brand-600 p-5 lg:col-span-12">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-700">
              <CalendarDays className="h-3.5 w-3.5" />
              <span>{formatDate(todayIso)}</span>
              <span>•</span>
              <span>Developer Focus</span>
            </div>
            <h1 className="mt-1 font-display text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              {getTimeGreeting()}, {user?.fullName?.split(' ')[0] || 'Developer'}
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Stay locked on today&apos;s sprint deliverables, blockers, and work-hour targets.
            </p>
          </div>

          {/* Live Check-In / Out + Timer */}
          <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5">
            {isCheckedInActive ? (
              <div className="mr-1 text-xs">
                <div className="font-semibold text-emerald-700">Checked In ({todayMyAtt?.workMode})</div>
                <div className="font-mono text-[11px] text-slate-600">
                  Live: {formatElapsedSince(todayMyAtt?.checkInAt ?? null, nowMs)}
                </div>
              </div>
            ) : todayMyAtt?.checkOutAt ? (
              <div className="mr-1 flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                <span>Shift complete ({todayMyAtt.workHours}h)</span>
              </div>
            ) : (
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
            )}

            {!todayMyAtt?.checkInAt ? (
              <Button
                size="sm"
                disabled={checkInMutation.isPending}
                onClick={() => checkInMutation.mutate()}
              >
                <LogIn className="h-3.5 w-3.5" />
                {checkInMutation.isPending ? 'Checking in...' : 'Check In'}
              </Button>
            ) : !todayMyAtt?.checkOutAt ? (
              <Button
                size="sm"
                variant="secondary"
                disabled={checkOutMutation.isPending}
                onClick={() => checkOutMutation.mutate()}
              >
                <LogOut className="h-3.5 w-3.5" />
                {checkOutMutation.isPending ? 'Checking out...' : 'Check Out'}
              </Button>
            ) : null}
          </div>
        </div>

        {/* Today daily hours cap bar (real timesheets) */}
        <ProgressBar
          value={todayHoursLogged}
          max={16}
          tone={todayHoursLogged >= 16 ? 'rose' : 'brand'}
          label={`Hours logged today: ${todayHoursLogged}h / 16.00h daily cap`}
          showPercent
        />
      </header>

      {/* 2. KPI Row (order-2) */}
      <section aria-label="Developer metrics" className="order-2 lg:col-span-12">
        {myTasksQuery.isLoading || summaryQuery.isLoading ? (
          <SkeletonKpiGrid count={4} />
        ) : myTasksQuery.isError ? (
          <ErrorAlert
            error={myTasksQuery.error}
            title="Unable to load sprint metrics"
            onRetry={() => myTasksQuery.refetch()}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiTile
              label="Assigned Projects"
              value={summaryQuery.data?.myAssignedProjects ?? projects.length}
              sub={`${projects.length} accessible workspace projects`}
              icon={FolderKanban}
              tone="brand"
            />
            <KpiTile
              label="My Open Tasks"
              value={summaryQuery.data?.myOpenTasks ?? openTasksCount}
              sub={`${myTasks.length} total assigned tasks`}
              icon={ListTodo}
              tone="amber"
            />
            <KpiTile
              label="Blocked / Priority"
              value={summaryQuery.data?.myBlockedTasks ?? blockedTasksCount}
              sub={`${priorityQueue.length} item(s) in focus queue`}
              icon={AlertTriangle}
              tone={blockedTasksCount > 0 ? 'rose' : 'emerald'}
            />
            <KpiTile
              label="Hours This Week"
              value={`${weekHoursLogged}h`}
              sub={`Total lifetime: ${summaryQuery.data?.myLoggedHours ?? 0}h`}
              icon={Clock}
              tone="emerald"
            />
          </div>
        )}
      </section>

      {/* 3. Main Delivery Column (mobile order-3; desktop 8 cols left) */}
      <div className="order-3 space-y-5 lg:col-span-8">
        {/* My Sprint Board */}
        <section className="surface-card p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                My Sprint Board
              </h2>
              <p className="text-xs text-slate-500">
                Drag cards or use quick dropdowns to update task stage, or log hours directly
              </p>
            </div>
            <Link
              to="/tasks"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
            >
              Open full board
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {myTasksQuery.isError ? (
            <ErrorAlert
              error={myTasksQuery.error}
              title="Failed to load sprint tasks"
              onRetry={() => myTasksQuery.refetch()}
            />
          ) : (
            <Suspense fallback={<SkeletonBlock className="h-72 w-full" />}>
              <KanbanBoard
                tasks={myTasks}
                columns={FULL_KANBAN_COLUMNS}
                projectNameById={projectNameById}
                loading={myTasksQuery.isLoading}
                compact
                maxPerColumn={4}
                canUpdate
                draggable
                updatingTaskId={updatingTaskId}
                onStatusChange={(task, nextStatus) =>
                  taskStatusMutation.mutate({ task, nextStatus })
                }
                onEdit={(task) => {
                  setEditingTask(task);
                  setTaskModalOpen(true);
                }}
                onLogHours={(task) => setLogHoursTask(task)}
              />
            </Suspense>
          )}
        </section>

        {/* Priority Queue */}
        <section className="surface-card p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-rose-600" />
              <h2 className="font-display text-base font-bold text-slate-900">
                Priority Queue ({priorityQueue.length})
              </h2>
            </div>
            <span className="text-xs text-slate-500">Blocked, Critical/High, or Due ≤ 3 days</span>
          </div>

          {myTasksQuery.isLoading ? (
            <SkeletonBlock className="h-28 w-full" />
          ) : priorityQueue.length === 0 ? (
            <EmptyState message="No urgent, blocked, or overdue tasks right now." />
          ) : (
            <div className="divide-y divide-slate-100">
              {priorityQueue.slice(0, 6).map((task) => {
                const isOverdue = Boolean(task.dueDate && task.dueDate < todayIso);
                return (
                  <div
                    key={task.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-brand-50 px-1.5 py-0.5 font-mono text-[11px] font-bold text-brand-700">
                          {task.taskKey}
                        </span>
                        <Badge value={task.priority} />
                        <Badge value={task.status} />
                        {isOverdue && (
                          <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                            OVERDUE
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTask(task);
                          setTaskModalOpen(true);
                        }}
                        className="mt-1 block truncate text-left text-sm font-semibold text-slate-900 hover:text-brand-700 hover:underline"
                      >
                        {task.title}
                      </button>
                      <div className="text-xs text-slate-500">
                        {task.projectCode}
                        {task.dueDate ? ` • Due ${formatDate(task.dueDate)}` : ''}
                        {` • ${task.loggedHours}h logged`}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setLogHoursTask(task)}
                      >
                        <Clock className="h-3.5 w-3.5" />
                        Log Hours
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Weekly Hours + Seed Task Activity Charts */}
        <Suspense
          fallback={
            <div className="grid gap-5 lg:grid-cols-2">
              <SkeletonChart />
              <SkeletonChart />
            </div>
          }
        >
          <DeveloperCharts
            timesheets={myTimesheets}
            timesheetsLoading={myTimesheetsQuery.isLoading}
          />
        </Suspense>

        {/* Assigned Projects */}
        <section className="surface-card p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-slate-900">
              Assigned Projects ({projects.length})
            </h2>
            <Link
              to="/projects"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
            >
              All projects
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {projectsQuery.isLoading ? (
            <SkeletonBlock className="h-24 w-full" />
          ) : projects.length === 0 ? (
            <EmptyState message="You are not assigned to any projects yet." />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {projects.slice(0, 4).map((p) => {
                const count = myTasks.filter((t) => t.projectId === p.id && t.status !== 'DONE').length;
                return (
                  <Link
                    key={p.id}
                    to={`/projects/${p.id}`}
                    className="rounded-xl border border-slate-200 p-3.5 transition hover:border-brand-300 hover:bg-slate-50/70"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-brand-700">
                        {p.projectCode}
                      </span>
                      <Badge value={p.status} />
                    </div>
                    <div className="mt-1 truncate text-sm font-semibold text-slate-900">
                      {p.name}
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      PM: {p.projectManagerName} • {count} open task(s)
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* 4. Quick Actions (mobile order-4; placed cleanly in side rail top or full strip) */}
      <div className="order-4 space-y-5 lg:order-4 lg:col-span-4">
        <section className="surface-card p-5">
          <h2 className="mb-3 font-display text-sm font-bold text-slate-900">Quick Actions</h2>
          <div className="grid grid-cols-2 gap-2">
            <Button
              size="sm"
              className="justify-start"
              disabled={projects.length === 0}
              onClick={() => {
                setEditingTask(null);
                setTaskModalOpen(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              Create Task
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
              onClick={() => navigate('/leaves')}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              Apply Leave
            </Button>
            <Button
              size="sm"
              variant="secondary"
              className="justify-start"
              onClick={() => navigate('/attendance?tab=my-reg')}
            >
              <Users className="h-3.5 w-3.5" />
              Regularize
            </Button>
          </div>
        </section>

        {/* Side Rail Items */}
        <section className="surface-card p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-slate-900">
              Leave Balance ({currentYear})
            </h2>
            <Link to="/leaves" className="text-xs font-semibold text-brand-700 hover:underline">
              History
            </Link>
          </div>
          {myBalanceQuery.isLoading ? (
            <SkeletonBlock className="mt-3 h-14 w-full" />
          ) : (
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-2">
                <div className="text-[10px] font-bold uppercase text-slate-500">Available</div>
                <div className="font-display text-lg font-bold text-slate-900">
                  {myBalanceQuery.data?.availableDays ?? 0}d
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-2">
                <div className="text-[10px] font-bold uppercase text-slate-500">Used</div>
                <div className="font-display text-lg font-bold text-slate-900">
                  {myBalanceQuery.data?.usedDays ?? 0}d
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-2">
                <div className="text-[10px] font-bold uppercase text-slate-500">Pending</div>
                <div className="font-display text-lg font-bold text-slate-900">
                  {myBalanceQuery.data?.pendingDays ?? 0}d
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Upcoming Holidays */}
        <section className="surface-card p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarRange className="h-4 w-4 text-brand-700" />
              <h2 className="font-display text-sm font-bold text-slate-900">
                Upcoming Holidays
              </h2>
            </div>
            <Link to="/holidays" className="text-xs font-semibold text-brand-700 hover:underline">
              Calendar
            </Link>
          </div>
          {holidaysQuery.isLoading ? (
            <SkeletonBlock className="h-16 w-full" />
          ) : upcomingHolidays.length === 0 ? (
            <p className="text-xs text-slate-500">No upcoming holidays this year.</p>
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

        {/* Pinned Announcements */}
        <section className="surface-card p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-brand-700" />
              <h2 className="font-display text-sm font-bold text-slate-900">
                Pinned Announcements
              </h2>
            </div>
            <Link to="/hr-desk" className="text-xs font-semibold text-brand-700 hover:underline">
              HR Desk
            </Link>
          </div>
          {announcementsQuery.isLoading ? (
            <SkeletonBlock className="h-20 w-full" />
          ) : pinnedAnnouncements.length === 0 ? (
            <p className="text-xs text-slate-500">No pinned announcements right now.</p>
          ) : (
            <div className="space-y-2.5">
              {pinnedAnnouncements.map((a) => (
                <div key={a.id} className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                    <Pin className="h-3 w-3 text-brand-700" />
                    <span className="truncate">{a.title}</span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-slate-600">{a.content}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Live Upcoming Syncs (GET /api/v1/meetings/upcoming) */}
        <section className="surface-card p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-slate-900">Upcoming Syncs</h2>
          </div>
          {meetingsQuery.isLoading ? (
            <SkeletonBlock className="h-20 w-full" />
          ) : meetingsQuery.isError ? (
            <ErrorAlert
              error={meetingsQuery.error}
              title="Unable to load meetings"
              onRetry={() => void meetingsQuery.refetch()}
            />
          ) : (meetingsQuery.data ?? []).length === 0 ? (
            <p className="text-xs text-slate-500">No upcoming meetings scheduled.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {(meetingsQuery.data ?? []).slice(0, 4).map((m) => (
                <li key={m.id} className="rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2">
                  <div className="font-semibold text-slate-900">{m.title}</div>
                  <div className="mt-0.5 text-slate-500">
                    {formatDateTime(m.startTime)}
                    {m.projectName ? ` • ${m.projectName}` : ''}
                  </div>
                  {m.meetingLink ? (
                    <a
                      href={m.meetingLink}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-0.5 inline-block text-[11px] font-semibold text-brand-700 hover:underline"
                    >
                      Join meeting
                    </a>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Shared Modals */}
      {taskModalOpen && (
        <TaskFormModal
          key={editingTask ? `edit-${editingTask.id}` : 'create-dev-task'}
          open={taskModalOpen}
          editing={editingTask}
          defaultProjectId={projects[0]?.id || 0}
          projects={projects}
          onClose={() => {
            setTaskModalOpen(false);
            setEditingTask(null);
          }}
        />
      )}

      {logHoursTask && (
        <QuickLogHoursModal
          key={`log-${logHoursTask.id}`}
          open={!!logHoursTask}
          task={logHoursTask}
          onClose={() => setLogHoursTask(null)}
        />
      )}
    </div>
  );
}
