import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  Building2,
  CalendarCheck2,
  CalendarDays,
  CalendarRange,
  Check,
  CheckSquare,
  Clock,
  FileText,
  FolderKanban,
  IndianRupee,
  LogIn,
  LogOut,
  Megaphone,
  Search,
  ShieldCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { adminApi } from '../api/admin.api';
import { clientsApi } from '../api/clients.api';
import { dashboardApi } from '../api/dashboard.api';
import { hrApi } from '../api/hr.api';
import { invoicesApi } from '../api/invoices.api';
import { leavesApi } from '../api/leaves.api';
import { projectsApi } from '../api/projects.api';
import { tasksApi } from '../api/tasks.api';
import { QuickLogHoursModal } from '../components/tasks/QuickLogHoursModal';
import { ApprovalList, type ApprovalItem } from '../components/ui/ApprovalList';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorAlert } from '../components/ui/ErrorAlert';
import { KpiTile } from '../components/ui/KpiTile';
import { SkeletonBlock, SkeletonKpiGrid } from '../components/ui/Skeleton';
import { TASK_STATUSES, formatEnumLabel } from '../constants/enums';
import { ROLE_METADATA } from '../constants/roles';
import { useAuth } from '../context/authContextValue';
import { useToast } from '../context/toastContextValue';
import { useAllPages } from '../hooks/useAllPages';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import type { TaskResponse, TaskStatus, WorkMode } from '../types/erp';
import { getLocalTodayIso } from '../utils/date';
import { formatCurrency, formatDate, parseApiError } from '../utils/format';

export function DashboardPage() {
  const { hasPermission, user, activeRole } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();

  const todayIso = getLocalTodayIso();
  const currentYear = new Date().getFullYear();

  const canReadUsers = hasPermission('USER_READ');
  const canReadClients = hasPermission('CLIENT_READ');
  const canReadProjects = hasPermission('PROJECT_READ');
  const canManageProjects = hasPermission('PROJECT_MANAGE');
  const canLogTime = hasPermission('TASK_UPDATE');
  const canReadBilling = hasPermission('BILLING_READ');
  const canApproveLeave = hasPermission('LEAVE_APPROVE');
  const canReadPayroll = hasPermission('PAYROLL_READ') || hasPermission('PAYROLL_MANAGE');
  const canManageHr = hasPermission('HR_MANAGE');

  const [workMode, setWorkMode] = useState<WorkMode>('OFFICE');
  const [approvalTab, setApprovalTab] = useState<'leaves' | 'regularizations'>('leaves');
  const [clientQuery, setClientQuery] = useState('');
  const [updatingTaskId, setUpdatingTaskId] = useState<number | null>(null);
  const [busyApprovalKey, setBusyApprovalKey] = useState<string | null>(null);
  const [logHoursTask, setLogHoursTask] = useState<TaskResponse | null>(null);

  const debouncedClientQuery = useDebouncedValue(clientQuery, 250).trim().toLowerCase();

  // Core summary (always allowed for authenticated user)
  const summaryQuery = useQuery({
    queryKey: ['dashboard', 'summary'],
    queryFn: dashboardApi.getSummary,
    staleTime: 60_000,
  });

  // Permission-gated module queries
  const myTasksQuery = useAllPages(
    ['tasks', 'my', 'custom-workspace'],
    (p, s) => tasksApi.listMy({ page: p, size: s }),
    { enabled: canReadProjects || canLogTime, staleTime: 30_000 },
  );

  const projectsQuery = useAllPages(
    ['projects', 'custom-workspace'],
    (p, s) => projectsApi.list({ page: p, size: s }),
    { enabled: canReadProjects, staleTime: 60_000 },
  );

  const clientsQuery = useAllPages(
    ['clients', 'custom-workspace'],
    (p, s) => clientsApi.list({ page: p, size: s }),
    { enabled: canReadClients, staleTime: 60_000 },
  );

  const invoicesQuery = useQuery({
    queryKey: ['invoices', 'custom-workspace'],
    queryFn: () => invoicesApi.list({ page: 0, size: 8 }),
    enabled: canReadBilling,
    staleTime: 60_000,
  });

  const pendingLeavesQuery = useQuery({
    queryKey: ['leaves', 'all', 'PENDING', 'custom-workspace'],
    queryFn: () => leavesApi.listAll({ status: 'PENDING', page: 0, size: 6 }),
    enabled: canApproveLeave,
    staleTime: 30_000,
  });

  const pendingRegsQuery = useQuery({
    queryKey: ['hr', 'regularizations', 'PENDING', 'custom-workspace'],
    queryFn: () => hrApi.listAllRegularizations({ status: 'PENDING', page: 0, size: 6 }),
    enabled: canApproveLeave || canManageHr,
    staleTime: 30_000,
  });

  const usersQuery = useQuery({
    queryKey: ['admin', 'users', 'custom-workspace'],
    queryFn: () => adminApi.listUsers({ page: 0, size: 6 }),
    enabled: canReadUsers,
    staleTime: 60_000,
  });

  // Self-service queries
  const myAttendanceQuery = useQuery({
    queryKey: ['hr', 'attendance', 'my', 'custom-today'],
    queryFn: () => hrApi.listMyAttendance({ page: 0, size: 10 }),
    staleTime: 30_000,
  });

  const holidaysQuery = useQuery({
    queryKey: ['hr', 'holidays', currentYear],
    queryFn: () => hrApi.listHolidays(currentYear),
    staleTime: 5 * 60_000,
  });

  const announcementsQuery = useQuery({
    queryKey: ['hr', 'announcements'],
    queryFn: () => hrApi.listAnnouncements(),
    staleTime: 2 * 60_000,
  });

  // Mutations
  const checkInMutation = useMutation({
    mutationFn: () => hrApi.checkIn({ workMode }),
    onSuccess: () => {
      showToast('Checked in for today.', 'success');
      void qc.invalidateQueries({ queryKey: ['hr', 'attendance'] });
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const checkOutMutation = useMutation({
    mutationFn: () => hrApi.checkOut({}),
    onSuccess: () => {
      showToast('Checked out cleanly.', 'success');
      void qc.invalidateQueries({ queryKey: ['hr', 'attendance'] });
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const updateTaskStatusMutation = useMutation({
    mutationFn: ({ task, nextStatus }: { task: TaskResponse; nextStatus: TaskStatus }) =>
      tasksApi.update(task.id, {
        title: task.title,
        description: task.description ?? undefined,
        projectId: task.projectId,
        assigneeId: task.assigneeId ?? undefined,
        taskType: task.taskType,
        priority: task.priority,
        status: nextStatus,
        estimatedHours: task.estimatedHours ?? undefined,
        loggedHours: task.loggedHours,
        dueDate: task.dueDate ?? undefined,
      }),
    onMutate: ({ task }) => setUpdatingTaskId(task.id),
    onSuccess: (_res, vars) => {
      showToast(`${vars.task.taskKey} updated to ${formatEnumLabel(vars.nextStatus)}.`, 'success');
      void qc.invalidateQueries({ queryKey: ['tasks'] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
    onSettled: () => setUpdatingTaskId(null),
  });

  const reviewLeaveMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: 'APPROVED' | 'REJECTED' }) =>
      leavesApi.review(id, { status }),
    onMutate: ({ id }) => setBusyApprovalKey(`leave-${id}`),
    onSuccess: (_res, vars) => {
      showToast(`Leave request ${vars.status.toLowerCase()}.`, 'success');
      void qc.invalidateQueries({ queryKey: ['leaves'] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
    onSettled: () => setBusyApprovalKey(null),
  });

  const reviewRegMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: 'APPROVED' | 'REJECTED' }) =>
      hrApi.reviewRegularization(id, { status }),
    onMutate: ({ id }) => setBusyApprovalKey(`reg-${id}`),
    onSuccess: (_res, vars) => {
      showToast(`Regularization ${vars.status.toLowerCase()}.`, 'success');
      void qc.invalidateQueries({ queryKey: ['hr', 'regularizations'] });
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
    onSettled: () => setBusyApprovalKey(null),
  });

  const data = summaryQuery.data;
  const roleMeta = ROLE_METADATA[activeRole];

  const todayRecord = useMemo(
    () => (myAttendanceQuery.data?.content ?? []).find((a) => a.workDate === todayIso) ?? null,
    [myAttendanceQuery.data?.content, todayIso],
  );

  const activeTasks = useMemo(
    () => (myTasksQuery.data ?? []).filter((t) => t.status !== 'DONE').slice(0, 6),
    [myTasksQuery.data],
  );

  const activeProjects = useMemo(() => (projectsQuery.data ?? []).slice(0, 5), [projectsQuery.data]);

  const filteredClients = useMemo(() => {
    const rows = clientsQuery.data ?? [];
    if (!debouncedClientQuery) return rows.slice(0, 4);
    return rows
      .filter((c) => {
        const hay = `${c.clientCode} ${c.companyName} ${c.contactPerson} ${c.contactEmail}`.toLowerCase();
        return hay.includes(debouncedClientQuery);
      })
      .slice(0, 6);
  }, [clientsQuery.data, debouncedClientQuery]);

  const upcomingHolidays = useMemo(
    () =>
      (holidaysQuery.data ?? [])
        .filter((h) => h.holidayDate >= todayIso)
        .sort((a, b) => a.holidayDate.localeCompare(b.holidayDate))
        .slice(0, 3),
    [holidaysQuery.data, todayIso],
  );

  const topAnnouncements = useMemo(
    () =>
      [...(announcementsQuery.data ?? [])]
        .sort((a, b) => Number(b.pinned) - Number(a.pinned))
        .slice(0, 3),
    [announcementsQuery.data],
  );

  const approvalItems: ApprovalItem[] = useMemo(() => {
    if (approvalTab === 'leaves') {
      return (pendingLeavesQuery.data?.content ?? []).map((lv) => {
        const key = `leave-${lv.id}`;
        const busy = busyApprovalKey === key;
        const isSelf = lv.employeeId === user?.id;
        return {
          id: lv.id,
          title: lv.employeeName,
          subtitle: `${lv.employeeCode} • ${formatDate(lv.startDate)} – ${formatDate(lv.endDate)} (${lv.totalDays}d)`,
          description: lv.reason,
          badge: { value: lv.leaveType },
          disabledNote: isSelf ? 'Own request' : undefined,
          actions: [
            {
              label: 'Approve',
              icon: Check,
              variant: 'primary',
              disabled: busy || isSelf,
              onClick: () => reviewLeaveMutation.mutate({ id: lv.id, status: 'APPROVED' }),
            },
            {
              label: 'Reject',
              icon: X,
              variant: 'danger',
              disabled: busy || isSelf,
              onClick: () => reviewLeaveMutation.mutate({ id: lv.id, status: 'REJECTED' }),
            },
          ],
        };
      });
    }

    return (pendingRegsQuery.data?.content ?? []).map((reg) => {
      const key = `reg-${reg.id}`;
      const busy = busyApprovalKey === key;
      const isSelf = reg.employeeId === user?.id;
      return {
        id: reg.id,
        title: reg.employeeName,
        subtitle: `${reg.employeeCode} • ${formatDate(reg.workDate)}`,
        description: reg.reason,
        badge: { value: reg.requestedStatus },
        disabledNote: isSelf ? 'Own request' : undefined,
        actions: [
          {
            label: 'Approve',
            icon: Check,
            variant: 'primary',
            disabled: busy || isSelf,
            onClick: () => reviewRegMutation.mutate({ id: reg.id, status: 'APPROVED' }),
          },
          {
            label: 'Reject',
            icon: X,
            variant: 'danger',
            disabled: busy || isSelf,
            onClick: () => reviewRegMutation.mutate({ id: reg.id, status: 'REJECTED' }),
          },
        ],
      };
    });
  }, [
    approvalTab,
    pendingLeavesQuery.data?.content,
    pendingRegsQuery.data?.content,
    busyApprovalKey,
    user?.id,
    reviewLeaveMutation,
    reviewRegMutation,
  ]);

  if (summaryQuery.isLoading) {
    return (
      <div className="space-y-6">
        <SkeletonBlock className="h-28 w-full" />
        <SkeletonKpiGrid count={4} />
        <SkeletonKpiGrid count={4} />
      </div>
    );
  }

  if (summaryQuery.error || !data) {
    return (
      <ErrorAlert
        error={summaryQuery.error}
        title="Unable to load custom workspace"
        onRetry={() => void summaryQuery.refetch()}
      />
    );
  }

  const userPermissions = user?.permissions ?? [];
  const showBillingSection =
    canReadBilling &&
    data.totalBilledAmount !== null &&
    data.totalCollectedAmount !== null &&
    data.totalOutstandingAmount !== null;

  return (
    <div className="space-y-6">
      {/* 1. Custom Role & Permission Workspace Header */}
      <section className="surface-card p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                <ShieldCheck className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
                {roleMeta.label}
              </span>
              <span className="text-xs text-slate-500">{formatDate(todayIso)}</span>
              <span className="text-xs text-slate-500">
                • {userPermissions.length} active permission{userPermissions.length === 1 ? '' : 's'}
              </span>
            </div>
            <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-slate-900">
              {user?.fullName ?? 'Custom Workspace'}
            </h1>
            <p className="mt-0.5 text-xs text-slate-600">
              Modular workspace assembled dynamically from your assigned RBAC permissions ({user?.roles?.join(', ') || 'Custom Role'}).
            </p>
            {userPermissions.length > 0 ? (
              <div className="mt-2.5 flex flex-wrap gap-1">
                {userPermissions.slice(0, 8).map((perm) => (
                  <span
                    key={perm}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[10px] font-medium text-slate-600"
                  >
                    {perm}
                  </span>
                ))}
                {userPermissions.length > 8 ? (
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                    +{userPermissions.length - 8} more
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {todayRecord?.checkInAt && !todayRecord.checkOutAt ? (
              <Button
                size="sm"
                variant="secondary"
                disabled={checkOutMutation.isPending}
                onClick={() => checkOutMutation.mutate()}
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                {checkOutMutation.isPending ? 'Checking out...' : 'Check Out'}
              </Button>
            ) : !todayRecord?.checkInAt ? (
              <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1">
                <select
                  aria-label="Work mode"
                  value={workMode}
                  onChange={(e) => setWorkMode(e.target.value as WorkMode)}
                  className="bg-transparent text-xs font-medium text-slate-700 focus:outline-none"
                >
                  <option value="OFFICE">Office</option>
                  <option value="WFH">WFH</option>
                  <option value="HYBRID">Hybrid</option>
                </select>
                <Button
                  size="sm"
                  disabled={checkInMutation.isPending}
                  onClick={() => checkInMutation.mutate()}
                >
                  <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                  {checkInMutation.isPending ? 'Checking in...' : 'Check In'}
                </Button>
              </div>
            ) : (
              <Badge value="COMPLETED" label="Checked out today" />
            )}
          </div>
        </div>
      </section>

      {/* 2. KPI Summary Grid */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {canReadProjects ? (
          <>
            <KpiTile
              label="My Assigned Projects"
              value={data.myAssignedProjects ?? 0}
              icon={FolderKanban}
              tone="brand"
            />
            <KpiTile
              label="My Open Tasks"
              value={data.myOpenTasks ?? 0}
              sub={`${data.myBlockedTasks ?? 0} blocked`}
              icon={CheckSquare}
              tone={(data.myBlockedTasks ?? 0) > 0 ? 'rose' : 'accent'}
            />
          </>
        ) : null}
        {canLogTime ? (
          <KpiTile
            label="My Logged Hours"
            value={`${data.myLoggedHours ?? 0}h`}
            sub={
              canManageProjects && data.totalLoggedHours !== null
                ? `Org total: ${data.totalLoggedHours}h`
                : 'Total hours tracked'
            }
            icon={Clock}
            tone="emerald"
          />
        ) : null}
        <KpiTile
          label="Available Leave Balance"
          value={`${data.myAvailableLeaveDays ?? 0}d`}
          sub={`${data.myPendingLeaveRequests ?? 0} pending request(s)`}
          icon={CalendarDays}
          tone="amber"
        />
        {canReadUsers && data.activeEmployees !== null ? (
          <KpiTile label="Active Workforce" value={data.activeEmployees} icon={Users} tone="slate" />
        ) : null}
        {canReadClients && data.activeClients !== null ? (
          <KpiTile label="Active Clients" value={data.activeClients} icon={Briefcase} tone="brand" />
        ) : null}
        {canReadBilling && data.overdueInvoices !== null && data.totalInvoices !== null ? (
          <KpiTile
            label="Overdue Invoices"
            value={`${data.overdueInvoices} / ${data.totalInvoices}`}
            icon={AlertTriangle}
            tone={data.overdueInvoices > 0 ? 'rose' : 'emerald'}
          />
        ) : null}
      </section>

      {/* 3. Main Permission Modules + Self-Service Rail */}
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          {/* PROJECT_READ / TASK_UPDATE Widget */}
          {(canReadProjects || canLogTime) ? (
            <section className="surface-card p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    My Delivery &amp; Tasks
                  </h2>
                  <p className="text-xs text-slate-500">
                    Enabled by <code className="rounded bg-slate-100 px-1 py-0.5 text-[11px]">PROJECT_READ / TASK_UPDATE</code>
                  </p>
                </div>
                <div className="flex items-center gap-3 text-xs font-semibold">
                  {canReadProjects ? (
                    <Link to="/projects" className="text-brand-700 hover:underline">
                      Projects ({projectsQuery.data?.length ?? 0})
                    </Link>
                  ) : null}
                  <Link
                    to="/tasks"
                    className="inline-flex items-center gap-1 text-brand-700 hover:underline"
                  >
                    Task Board <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              {myTasksQuery.isLoading ? (
                <SkeletonBlock className="h-32 w-full" />
              ) : activeTasks.length === 0 ? (
                <EmptyState
                  message="No active tasks assigned"
                  description="Assigned open tasks will appear here for quick status updates and hour logging."
                />
              ) : (
                <div className="space-y-2.5">
                  {activeTasks.map((task) => {
                    const isBusy = updatingTaskId === task.id;
                    return (
                      <div
                        key={task.id}
                        className="flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-[11px] font-semibold text-slate-500">
                              {task.taskKey}
                            </span>
                            <Badge value={task.priority} />
                            <span className="text-[11px] text-slate-400">{task.projectCode}</span>
                          </div>
                          <p className="mt-1 truncate text-sm font-semibold text-slate-900">
                            {task.title}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <select
                            aria-label={`Status for ${task.taskKey}`}
                            value={task.status}
                            disabled={isBusy || !canLogTime}
                            onChange={(e) =>
                              updateTaskStatusMutation.mutate({
                                task,
                                nextStatus: e.target.value as TaskStatus,
                              })
                            }
                            className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs text-slate-700"
                          >
                            {TASK_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {formatEnumLabel(s)}
                              </option>
                            ))}
                          </select>
                          {canLogTime ? (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => setLogHoursTask(task)}
                            >
                              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                              Log
                            </Button>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {activeProjects.length > 0 ? (
                <div className="mt-4 border-t border-slate-100 pt-3">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Accessible Projects
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {activeProjects.map((p) => (
                      <Link
                        key={p.id}
                        to={`/projects/${p.id}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 hover:border-brand-400 hover:text-brand-700"
                      >
                        <span className="font-mono text-[11px] text-slate-500">{p.projectCode}</span>
                        <span>{p.name}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              ) : null}
            </section>
          ) : null}

          {/* LEAVE_APPROVE / HR_MANAGE Widget */}
          {(canApproveLeave || canManageHr) ? (
            <ApprovalList
              title="Team Approvals Queue"
              subtitle="Enabled by LEAVE_APPROVE / HR_MANAGE permission"
              tabs={[
                {
                  key: 'leaves',
                  label: 'Leave Requests',
                  count: pendingLeavesQuery.data?.page.totalElements ?? 0,
                },
                {
                  key: 'regularizations',
                  label: 'Regularizations',
                  count: pendingRegsQuery.data?.page.totalElements ?? 0,
                },
              ]}
              activeTab={approvalTab}
              onTabChange={(k) => setApprovalTab(k as 'leaves' | 'regularizations')}
              items={approvalItems}
              loading={
                approvalTab === 'leaves' ? pendingLeavesQuery.isLoading : pendingRegsQuery.isLoading
              }
              error={approvalTab === 'leaves' ? pendingLeavesQuery.error : pendingRegsQuery.error}
              onRetry={() =>
                approvalTab === 'leaves'
                  ? void pendingLeavesQuery.refetch()
                  : void pendingRegsQuery.refetch()
              }
              viewAllTo={approvalTab === 'leaves' ? '/leaves' : '/attendance'}
              viewAllLabel={approvalTab === 'leaves' ? 'Open Leaves' : 'Open Attendance'}
            />
          ) : null}

          {/* BILLING_READ Widget */}
          {showBillingSection ? (
            <section className="surface-card p-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Billing &amp; Invoices Overview
                  </h2>
                  <p className="text-xs text-slate-500">
                    Enabled by <code className="rounded bg-slate-100 px-1 py-0.5 text-[11px]">BILLING_READ</code>
                  </p>
                </div>
                <Link
                  to="/invoices"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
                >
                  Open Invoices <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase text-slate-500">
                    <IndianRupee className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
                    Billed
                  </p>
                  <p className="mt-1 text-lg font-bold text-slate-900">
                    {formatCurrency(data.totalBilledAmount!)}
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
                  <p className="text-[11px] font-semibold uppercase text-emerald-700">Collected</p>
                  <p className="mt-1 text-lg font-bold text-emerald-900">
                    {formatCurrency(data.totalCollectedAmount!)}
                  </p>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
                  <p className="text-[11px] font-semibold uppercase text-amber-700">Outstanding</p>
                  <p className="mt-1 text-lg font-bold text-amber-900">
                    {formatCurrency(data.totalOutstandingAmount!)}
                  </p>
                </div>
              </div>

              {invoicesQuery.data?.content && invoicesQuery.data.content.length > 0 ? (
                <div className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {invoicesQuery.data.content.slice(0, 5).map((inv) => (
                    <div
                      key={inv.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">
                          {inv.invoiceNumber} • {inv.clientName}
                        </p>
                        <p className="text-[11px] text-slate-500">Due {formatDate(inv.dueDate)}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="font-semibold text-slate-800">
                          {formatCurrency(inv.balanceDue)}
                        </span>
                        <Badge value={inv.status} />
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </section>
          ) : null}

          {/* CLIENT_READ Widget */}
          {canReadClients ? (
            <section className="surface-card p-5">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Client Directory Snapshot
                  </h2>
                  <p className="text-xs text-slate-500">
                    Enabled by <code className="rounded bg-slate-100 px-1 py-0.5 text-[11px]">CLIENT_READ</code>
                  </p>
                </div>
                <Link
                  to="/clients"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
                >
                  All Clients <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
              <div className="relative mb-3">
                <Search
                  className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={clientQuery}
                  onChange={(e) => setClientQuery(e.target.value)}
                  placeholder="Search clients..."
                  aria-label="Search clients"
                  className="h-8.5 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-xs text-slate-700 focus:border-brand-600 focus:outline-none"
                />
              </div>
              {clientsQuery.isLoading ? (
                <SkeletonBlock className="h-24 w-full" />
              ) : filteredClients.length === 0 ? (
                <EmptyState message="No clients match filter" description="Adjust search query." />
              ) : (
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {filteredClients.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-semibold text-slate-900">{c.companyName}</span>
                        <Badge value={c.status} />
                      </div>
                      <p className="mt-1 text-slate-600">{c.contactPerson}</p>
                      <p className="truncate text-[11px] text-slate-500">{c.contactEmail}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ) : null}

          {/* USER_READ Widget */}
          {canReadUsers ? (
            <section className="surface-card p-5">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Employee Directory Preview
                  </h2>
                  <p className="text-xs text-slate-500">
                    Enabled by <code className="rounded bg-slate-100 px-1 py-0.5 text-[11px]">USER_READ</code>
                  </p>
                </div>
                <Link
                  to="/admin/users"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
                >
                  Open Directory <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
              {usersQuery.isLoading ? (
                <SkeletonBlock className="h-24 w-full" />
              ) : (
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {(usersQuery.data?.content ?? []).map((emp) => (
                    <div
                      key={emp.id}
                      className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">{emp.fullName}</p>
                        <p className="truncate text-[11px] text-slate-500">
                          {emp.employeeCode} • {emp.departmentName ?? 'Unassigned'}
                        </p>
                      </div>
                      <Badge value={emp.active ? 'ACTIVE' : 'INACTIVE'} />
                    </div>
                  ))}
                </div>
              )}
            </section>
          ) : null}
        </div>

        {/* 4. Right Self-Service & Shortcuts Rail */}
        <aside className="space-y-5">
          <section className="surface-card p-5">
            <h2 className="font-display text-sm font-bold text-slate-900">Quick Module Shortcuts</h2>
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
              <Link
                to="/attendance"
                className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-medium text-slate-700 hover:border-brand-300 hover:text-brand-700"
              >
                <CalendarCheck2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Attendance
              </Link>
              <Link
                to="/leaves"
                className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-medium text-slate-700 hover:border-brand-300 hover:text-brand-700"
              >
                <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Leaves
              </Link>
              <Link
                to="/payroll"
                className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-medium text-slate-700 hover:border-brand-300 hover:text-brand-700"
              >
                <Wallet className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {canReadPayroll ? 'Payroll' : 'My Payslips'}
              </Link>
              <Link
                to="/hr-desk"
                className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-medium text-slate-700 hover:border-brand-300 hover:text-brand-700"
              >
                <Megaphone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                HR Desk
              </Link>
              {canLogTime ? (
                <Link
                  to="/timesheets"
                  className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-medium text-slate-700 hover:border-brand-300 hover:text-brand-700"
                >
                  <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Timesheets
                </Link>
              ) : null}
              {canReadUsers ? (
                <Link
                  to="/admin/departments"
                  className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-medium text-slate-700 hover:border-brand-300 hover:text-brand-700"
                >
                  <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Departments
                </Link>
              ) : null}
              {canReadBilling ? (
                <Link
                  to="/invoices"
                  className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-medium text-slate-700 hover:border-brand-300 hover:text-brand-700"
                >
                  <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Invoices
                </Link>
              ) : null}
            </div>
          </section>

          <section className="surface-card space-y-4 p-5">
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="font-display text-sm font-bold text-slate-900">
                  Upcoming Holidays
                </h2>
                <CalendarRange className="h-4 w-4 text-slate-400" aria-hidden="true" />
              </div>
              {upcomingHolidays.length === 0 ? (
                <p className="text-xs text-slate-500">No upcoming holidays scheduled.</p>
              ) : (
                <ul className="space-y-1.5 text-xs">
                  {upcomingHolidays.map((h) => (
                    <li
                      key={h.id}
                      className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5"
                    >
                      <span className="font-medium text-slate-800">{h.name}</span>
                      <span className="text-slate-500">{formatDate(h.holidayDate)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="border-t border-slate-100 pt-3">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="font-display text-sm font-bold text-slate-900">Announcements</h2>
                <Megaphone className="h-4 w-4 text-slate-400" aria-hidden="true" />
              </div>
              {topAnnouncements.length === 0 ? (
                <p className="text-xs text-slate-500">No announcements published.</p>
              ) : (
                <div className="space-y-2">
                  {topAnnouncements.map((a) => (
                    <div key={a.id} className="rounded-lg bg-slate-50 p-2.5 text-xs">
                      <p className="font-semibold text-slate-900">{a.title}</p>
                      <p className="mt-0.5 line-clamp-2 text-slate-600">{a.content}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </aside>
      </div>

      <QuickLogHoursModal
        open={Boolean(logHoursTask)}
        task={logHoursTask}
        onClose={() => setLogHoursTask(null)}
      />
    </div>
  );
}
