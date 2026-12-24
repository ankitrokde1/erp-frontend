import { Suspense, lazy, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  CalendarDays,
  CalendarRange,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileWarning,
  FolderKanban,
  FolderPlus,
  ListTodo,
  LogIn,
  LogOut,
  Plus,
  X,
} from 'lucide-react';
import { adminApi } from '../../api/admin.api';
import { dashboardApi } from '../../api/dashboard.api';
import { hrApi } from '../../api/hr.api';
import { invoicesApi } from '../../api/invoices.api';
import { leavesApi } from '../../api/leaves.api';
import { meetingsApi } from '../../api/meetings.api';
import { projectsApi } from '../../api/projects.api';
import { tasksApi } from '../../api/tasks.api';
import { ClientFormModal } from '../../components/clients/ClientFormModal';
import { ProjectFormModal } from '../../components/projects/ProjectFormModal';
import { TaskFormModal } from '../../components/tasks/TaskFormModal';
import { COMPACT_KANBAN_COLUMNS } from '../../constants/kanban';
import { ApprovalList, type ApprovalItem } from '../../components/ui/ApprovalList';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { FormField } from '../../components/ui/FormField';
import { KpiTile } from '../../components/ui/KpiTile';
import { Modal } from '../../components/ui/Modal';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { SkeletonBlock, SkeletonChart, SkeletonKpiGrid } from '../../components/ui/Skeleton';
import { useToast } from '../../context/toastContextValue';
import { formatEnumLabel } from '../../constants/enums';
import { useAuth } from '../../context/authContextValue';
import { useAllPages } from '../../hooks/useAllPages';
import { useTasksByProjects } from '../../hooks/useTasksByProjects';
import type {
  AttendanceRegularizationResponse,
  AttendanceResponse,
  LeaveResponse,
  TaskResponse,
  TaskStatus,
  WorkMode,
} from '../../types/erp';
import { getLocalTodayIso } from '../../utils/date';
import { formatCurrency, formatDate, parseApiError } from '../../utils/format';

const PmCharts = lazy(() => import('../../components/charts/PmCharts'));
const KanbanBoard = lazy(() =>
  import('../../components/tasks/KanbanBoard').then((m) => ({ default: m.KanbanBoard })),
);

type DueWindow = 'ALL' | 'THIS_MONTH' | 'OVERDUE';

function getTimeGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function getAttendanceStatusBadge(rec: AttendanceResponse | undefined) {
  if (!rec) {
    return {
      label: 'Not Marked',
      cls: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
    };
  }
  if (rec.workMode === 'WFH' && (rec.status === 'PRESENT' || rec.status === 'HALF_DAY')) {
    return {
      label: rec.status === 'HALF_DAY' ? 'WFH (Half)' : 'WFH',
      cls: 'bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
    };
  }
  if (rec.status === 'PRESENT') {
    return {
      label: 'Present',
      cls: 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    };
  }
  if (rec.status === 'HALF_DAY') {
    return {
      label: 'Half Day',
      cls: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
    };
  }
  if (rec.status === 'ON_LEAVE') {
    return {
      label: 'On Leave',
      cls: 'bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800',
    };
  }
  return {
    label: 'Absent',
    cls: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
  };
}

export default function PmDashboardPage() {
  const { user, hasPermission } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const canManageProjects = hasPermission('PROJECT_MANAGE');
  const canManageClients = hasPermission('CLIENT_MANAGE');
  const canUpdateTasks = hasPermission('TASK_UPDATE');
  const canReadUsers = hasPermission('USER_READ');
  const canApproveLeave = hasPermission('LEAVE_APPROVE');
  const canReadBilling = hasPermission('BILLING_READ');

  const today = new Date();
  const todayIso = getLocalTodayIso();
  const currentYear = today.getFullYear();
  const currentMonthPrefix = todayIso.slice(0, 7);

  const [dueWindow, setDueWindow] = useState<DueWindow>('ALL');
  const [approvalTab, setApprovalTab] = useState<'leaves' | 'regularizations'>('leaves');
  const [checkInMode, setCheckInMode] = useState<WorkMode>('OFFICE');
  const [updatingTaskId, setUpdatingTaskId] = useState<number | null>(null);

  // Quick action modals
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [clientModalOpen, setClientModalOpen] = useState(false);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskResponse | null>(null);
  const [deleteTaskTarget, setDeleteTaskTarget] = useState<TaskResponse | null>(null);

  // Approval dialogs
  const [leaveReviewTarget, setLeaveReviewTarget] = useState<{
    item: LeaveResponse;
    decision: 'APPROVED' | 'REJECTED';
  } | null>(null);
  const [leaveRemark, setLeaveRemark] = useState('');
  const [regReviewTarget, setRegReviewTarget] = useState<{
    item: AttendanceRegularizationResponse;
    decision: 'APPROVED' | 'REJECTED';
  } | null>(null);
  const [regRemark, setRegRemark] = useState('');

  // Complete queries (parallel)
  const summaryQuery = useQuery({
    queryKey: ['dashboard', 'summary', 'compare-prev'],
    queryFn: () => dashboardApi.getSummaryWithComparison({ comparePreviousMonth: true }),
    staleTime: 30_000,
  });

  const meetingsQuery = useQuery({
    queryKey: ['meetings', 'upcoming'],
    queryFn: () => meetingsApi.listUpcoming(),
    staleTime: 60_000,
  });

  const projectsQuery = useAllPages(
    ['projects', 'all-full'],
    (p, s) => projectsApi.list({ page: p, size: s }),
    { staleTime: 60_000 },
  );

  const allProjects = useMemo(() => projectsQuery.data || [], [projectsQuery.data]);
  const allProjectIds = useMemo(() => allProjects.map((p) => p.id), [allProjects]);

  const tasksMultiQuery = useTasksByProjects(allProjectIds, {
    enabled: allProjectIds.length > 0,
    staleTime: 60_000,
  });

  const usersQuery = useAllPages(
    ['admin', 'users', 'all-full'],
    (p, s) => adminApi.listUsers({ page: p, size: s }),
    { enabled: canReadUsers, staleTime: 120_000 },
  );

  const todayTeamAttQuery = useAllPages(
    ['hr', 'attendance', 'team-all', todayIso],
    (p, s) => hrApi.listTeamAttendance({ workDate: todayIso, page: p, size: s }),
    { enabled: canReadUsers, staleTime: 60_000 },
  );

  const pendingLeavesQuery = useAllPages(
    ['leaves', 'pending-all'],
    (p, s) => leavesApi.listAll({ status: 'PENDING', page: p, size: s }),
    { enabled: canApproveLeave, staleTime: 30_000 },
  );

  const pendingRegsQuery = useAllPages(
    ['hr', 'regularizations', 'pending-all'],
    (p, s) => hrApi.listAllRegularizations({ status: 'PENDING', page: p, size: s }),
    { enabled: canApproveLeave, staleTime: 30_000 },
  );

  const overdueInvoicesQuery = useAllPages(
    ['invoices', 'overdue-all'],
    (p, s) => invoicesApi.list({ status: 'OVERDUE', page: p, size: s }),
    { enabled: canReadBilling, staleTime: 60_000 },
  );

  const holidaysQuery = useQuery({
    queryKey: ['hr', 'holidays', currentYear],
    queryFn: () => hrApi.listHolidays(currentYear),
    staleTime: 300_000,
  });

  const myBalanceQuery = useQuery({
    queryKey: ['leaves', 'balance', currentYear],
    queryFn: () => leavesApi.getMyBalance(currentYear),
    staleTime: 60_000,
  });

  const myAttQuery = useQuery({
    queryKey: ['hr', 'attendance', 'my', 'recent'],
    queryFn: () => hrApi.listMyAttendance({ page: 0, size: 10 }),
    staleTime: 30_000,
  });

  // Mutations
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
      const qKey = ['tasks', 'project-all', task.projectId];
      await qc.cancelQueries({ queryKey: qKey });
      const prev = qc.getQueryData<TaskResponse[]>(qKey);
      if (prev) {
        qc.setQueryData<TaskResponse[]>(
          qKey,
          prev.map((t) => (t.id === task.id ? { ...t, status: nextStatus } : t)),
        );
      }
      return { qKey, prev };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(ctx.qKey, ctx.prev);
      showToast(parseApiError(err).message, 'error');
    },
    onSuccess: (_res, { task, nextStatus }) => {
      showToast(`${task.taskKey} moved to ${formatEnumLabel(nextStatus)}`, 'success');
      qc.invalidateQueries({ queryKey: ['tasks'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onSettled: () => setUpdatingTaskId(null),
  });

  const deleteTaskMutation = useMutation({
    mutationFn: (id: number) => tasksApi.remove(id),
    onSuccess: () => {
      showToast('Task deleted', 'success');
      qc.invalidateQueries({ queryKey: ['tasks'] });
      qc.invalidateQueries({ queryKey: ['projects'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      setDeleteTaskTarget(null);
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const reviewLeaveMutation = useMutation({
    mutationFn: ({
      id,
      status,
      remark,
    }: {
      id: number;
      status: 'APPROVED' | 'REJECTED';
      remark?: string;
    }) => leavesApi.review(id, { status, remark }),
    onSuccess: () => {
      showToast('Leave request reviewed', 'success');
      qc.invalidateQueries({ queryKey: ['leaves'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      setLeaveReviewTarget(null);
      setLeaveRemark('');
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const reviewRegMutation = useMutation({
    mutationFn: ({
      id,
      status,
      remark,
    }: {
      id: number;
      status: 'APPROVED' | 'REJECTED';
      remark?: string;
    }) => hrApi.reviewRegularization(id, { status, remark }),
    onSuccess: () => {
      showToast('Attendance regularization reviewed', 'success');
      qc.invalidateQueries({ queryKey: ['hr', 'regularizations'] });
      qc.invalidateQueries({ queryKey: ['hr', 'attendance'] });
      setRegReviewTarget(null);
      setRegRemark('');
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const checkInMutation = useMutation({
    mutationFn: () => hrApi.checkIn({ workMode: checkInMode }),
    onSuccess: () => {
      showToast('Checked in for today', 'success');
      qc.invalidateQueries({ queryKey: ['hr', 'attendance'] });
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const checkOutMutation = useMutation({
    mutationFn: () => hrApi.checkOut({ workMode: checkInMode }),
    onSuccess: () => {
      showToast('Checked out cleanly', 'success');
      qc.invalidateQueries({ queryKey: ['hr', 'attendance'] });
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  // Derived data (memoized over complete API lists)
  const allTasks = tasksMultiQuery.tasks;
  const projectNameById = useMemo(
    () => new Map(allProjects.map((p) => [p.id, p.name])),
    [allProjects],
  );

  const overdueTasksCount = useMemo(
    () => allTasks.filter((t) => t.dueDate && t.dueDate < todayIso && t.status !== 'DONE').length,
    [allTasks, todayIso],
  );

  const computedOpenTasks = useMemo(
    () =>
      allTasks.filter(
        (t) =>
          t.status === 'TODO' ||
          t.status === 'IN_PROGRESS' ||
          t.status === 'IN_REVIEW' ||
          t.status === 'QA_TESTING',
      ).length,
    [allTasks],
  );

  const computedBlockedTasks = useMemo(
    () => allTasks.filter((t) => t.status === 'BLOCKED').length,
    [allTasks],
  );

  const activeProjectsList = useMemo(() => {
    const active = allProjects.filter((p) => p.status === 'IN_PROGRESS');
    return active.length > 0 ? active : allProjects;
  }, [allProjects]);

  const projectProgressRows = useMemo(() => {
    return activeProjectsList.slice(0, 6).map((project) => {
      const pTasks = tasksMultiQuery.tasksByProject.get(project.id) || [];
      const doneCount = pTasks.filter((t) => t.status === 'DONE').length;
      const totalTasks = pTasks.length;
      const budget = project.budgetAmount ?? 0;
      const paid = project.paidAmount ?? 0;
      const hasBudget = budget > 0;
      const budgetPaidPct = hasBudget ? Math.min(100, Math.round((paid / budget) * 100)) : 0;

      return {
        project,
        doneCount,
        totalTasks,
        budget,
        paid,
        hasBudget,
        budgetPaidPct,
      };
    });
  }, [activeProjectsList, tasksMultiQuery.tasksByProject]);

  const scopedKanbanTasks = useMemo(() => {
    if (dueWindow === 'ALL') return allTasks;
    if (dueWindow === 'THIS_MONTH') {
      return allTasks.filter((t) => t.dueDate?.startsWith(currentMonthPrefix));
    }
    return allTasks.filter((t) => t.dueDate && t.dueDate < todayIso && t.status !== 'DONE');
  }, [allTasks, dueWindow, currentMonthPrefix, todayIso]);

  const kanbanColumnTotals = useMemo<Partial<Record<TaskStatus, number>>>(
    () => ({
      TODO: scopedKanbanTasks.filter((t) => t.status === 'TODO').length,
      IN_PROGRESS: scopedKanbanTasks.filter((t) => t.status === 'IN_PROGRESS').length,
      IN_REVIEW: scopedKanbanTasks.filter((t) => t.status === 'IN_REVIEW').length,
      DONE: scopedKanbanTasks.filter((t) => t.status === 'DONE').length,
    }),
    [scopedKanbanTasks],
  );

  const attendanceByEmployeeId = useMemo(
    () => new Map((todayTeamAttQuery.data || []).map((a) => [a.employeeId, a])),
    [todayTeamAttQuery.data],
  );

  const teamRoster = useMemo(() => {
    const active = (usersQuery.data || []).filter((u) => u.active);
    const reports = active.filter((u) => u.reportingManagerId === user?.id);
    return {
      isDirectReports: reports.length > 0,
      members: (reports.length > 0 ? reports : active).slice(0, 7),
      totalCount: reports.length > 0 ? reports.length : active.length,
    };
  }, [usersQuery.data, user?.id]);

  const pendingLeaves = useMemo(() => pendingLeavesQuery.data || [], [pendingLeavesQuery.data]);
  const pendingRegs = useMemo(() => pendingRegsQuery.data || [], [pendingRegsQuery.data]);

  const approvalItems = useMemo<ApprovalItem[]>(() => {
    if (approvalTab === 'leaves') {
      return pendingLeaves.slice(0, 5).map((lv) => ({
        id: lv.id,
        title: lv.employeeName,
        subtitle: `${lv.employeeCode} • ${lv.totalDays}d (${formatDate(lv.startDate)} – ${formatDate(lv.endDate)})`,
        description: lv.reason,
        badge: { value: lv.leaveType, label: formatEnumLabel(lv.leaveType) },
        actions: [
          {
            label: 'Approve',
            icon: Check,
            disabled: reviewLeaveMutation.isPending,
            onClick: () => {
              setLeaveRemark('');
              setLeaveReviewTarget({ item: lv, decision: 'APPROVED' });
            },
          },
          {
            label: 'Reject',
            variant: 'danger',
            icon: X,
            disabled: reviewLeaveMutation.isPending,
            onClick: () => {
              setLeaveRemark('');
              setLeaveReviewTarget({ item: lv, decision: 'REJECTED' });
            },
          },
        ],
      }));
    }

    return pendingRegs.slice(0, 5).map((reg) => ({
      id: reg.id,
      title: reg.employeeName,
      subtitle: `${reg.employeeCode} • ${formatDate(reg.workDate)} (${reg.requestedHours}h)`,
      description: reg.reason,
      badge: { value: reg.requestedStatus, label: formatEnumLabel(reg.requestedStatus) },
      secondaryBadge: { value: reg.requestedWorkMode },
      actions: [
        {
          label: 'Approve',
          icon: Check,
          disabled: reviewRegMutation.isPending,
          onClick: () => {
            setRegRemark('');
            setRegReviewTarget({ item: reg, decision: 'APPROVED' });
          },
        },
        {
          label: 'Reject',
          variant: 'danger',
          icon: X,
          disabled: reviewRegMutation.isPending,
          onClick: () => {
            setRegRemark('');
            setRegReviewTarget({ item: reg, decision: 'REJECTED' });
          },
        },
      ],
    }));
  }, [
    approvalTab,
    pendingLeaves,
    pendingRegs,
    reviewLeaveMutation.isPending,
    reviewRegMutation.isPending,
  ]);

  const upcomingHolidays = useMemo(
    () =>
      (holidaysQuery.data || [])
        .filter((h) => h.holidayDate >= todayIso)
        .sort((a, b) => a.holidayDate.localeCompare(b.holidayDate))
        .slice(0, 4),
    [holidaysQuery.data, todayIso],
  );

  const todayMyAtt = useMemo(
    () => (myAttQuery.data?.content || []).find((a) => a.workDate === todayIso),
    [myAttQuery.data?.content, todayIso],
  );

  const summary = summaryQuery.data;
  const activeProjectCount =
    summary?.activeProjects ?? allProjects.filter((p) => p.status === 'IN_PROGRESS').length;
  const openTaskCount = summary?.openTasks ?? computedOpenTasks;
  const blockedTaskCount = summary?.blockedTasks ?? computedBlockedTasks;
  const pendingApprovalTotal = pendingLeaves.length + pendingRegs.length;
  const overdueInvoices = overdueInvoicesQuery.data || [];

  const kpisLoading = summaryQuery.isLoading || projectsQuery.isLoading;

  return (
    <div className="flex flex-col gap-5 lg:grid lg:grid-cols-12 lg:items-start">
      {/* 1. Greeting & Scope Strip (order-1 mobile & desktop full width) */}
      <header className="surface-card order-1 flex flex-wrap items-center justify-between gap-4 border-l-4 border-l-brand-600 p-5 lg:col-span-12">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider text-accent-700 dark:text-accent-300">
            <CalendarDays className="h-3.5 w-3.5" />
            <span>{formatDate(todayIso)}</span>
            <span>•</span>
            <span>Project Command</span>
          </div>
          <h1 className="mt-1 font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
            {getTimeGreeting()}, {user?.fullName?.split(' ')[0] || 'Manager'}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Track delivery progress, task health, project budgets, and team approvals from live API data.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label
            htmlFor="pm-due-window"
            className="text-xs font-semibold text-slate-500 dark:text-slate-400"
          >
            Board Scope:
          </label>
          <select
            id="pm-due-window"
            value={dueWindow}
            onChange={(e) => setDueWindow(e.target.value as DueWindow)}
            className="input-field w-auto py-1.5 text-xs font-semibold"
          >
            <option value="ALL">All Project Tasks ({allTasks.length})</option>
            <option value="THIS_MONTH">Due This Month</option>
            <option value="OVERDUE">Overdue Only ({overdueTasksCount})</option>
          </select>
        </div>
      </header>

      {/* 2. KPI Row (order-2 mobile & desktop full width) */}
      <section aria-label="Delivery summary metrics" className="order-2 lg:col-span-12">
        {summaryQuery.isError && projectsQuery.isError ? (
          <ErrorAlert
            error={summaryQuery.error || projectsQuery.error}
            title="Failed to load PM dashboard summary"
            onRetry={() => {
              summaryQuery.refetch();
              projectsQuery.refetch();
            }}
          />
        ) : kpisLoading ? (
          <SkeletonKpiGrid count={4} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiTile
              label="Active Projects"
              value={activeProjectCount}
              sub={
                summary?.previousMonth?.activeProjects != null &&
                summary.previousMonth.activeProjects > 0
                  ? `${allProjects.length} total • ${
                      activeProjectCount >= summary.previousMonth.activeProjects ? '+' : ''
                    }${Math.round(
                      ((activeProjectCount - summary.previousMonth.activeProjects) /
                        summary.previousMonth.activeProjects) *
                        100,
                    )}% vs last month`
                  : `${allProjects.length} total projects in workspace`
              }
              icon={FolderKanban}
              tone="brand"
            />
            <KpiTile
              label="Open Tasks"
              value={openTaskCount}
              sub={`${allTasks.length} total tasks across projects`}
              icon={ListTodo}
              tone="accent"
            />
            <KpiTile
              label="Blocked Tasks"
              value={blockedTaskCount}
              sub={
                overdueTasksCount > 0
                  ? `${overdueTasksCount} overdue tasks`
                  : 'No overdue tasks'
              }
              icon={AlertTriangle}
              tone={blockedTaskCount > 0 ? 'rose' : 'emerald'}
            />
            <KpiTile
              label="Pending Approvals"
              value={pendingApprovalTotal}
              sub={`${pendingLeaves.length} leaves • ${pendingRegs.length} regularizations`}
              icon={ClipboardCheck}
              tone={pendingApprovalTotal > 0 ? 'amber' : 'emerald'}
            />
          </div>
        )}
      </section>

      {/* 3. Quick Actions Strip (mobile order-5 per spec, desktop order-3 full width) */}
      <section
        aria-label="Quick actions"
        className="surface-card order-5 flex flex-wrap items-center justify-between gap-3 px-4 py-3 lg:order-3 lg:col-span-12"
      >
        <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Quick Actions
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {canManageProjects && (
            <Button size="sm" onClick={() => setProjectModalOpen(true)}>
              <FolderPlus className="h-3.5 w-3.5" />
              New Project
            </Button>
          )}
          {canUpdateTasks && (
            <Button
              size="sm"
              variant="secondary"
              disabled={allProjects.length === 0}
              onClick={() => {
                setEditingTask(null);
                setTaskModalOpen(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              Create Task
            </Button>
          )}
          {canManageClients && (
            <Button size="sm" variant="secondary" onClick={() => setClientModalOpen(true)}>
              <Briefcase className="h-3.5 w-3.5" />
              Add Client
            </Button>
          )}
          {canUpdateTasks && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => navigate('/timesheets?action=log')}
            >
              <Clock className="h-3.5 w-3.5" />
              Log Hours
            </Button>
          )}
          {canApproveLeave && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => navigate('/leaves?tab=team')}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              Review Leaves
            </Button>
          )}
        </div>
      </section>

      {/* Left / Main Delivery Column wrapper (`contents` on mobile preserves exact order; 8 cols on lg) */}
      <div className="contents lg:order-4 lg:col-span-8 lg:flex lg:flex-col lg:gap-5">
        {/* Project Progress (mobile order-3) */}
        <section className="surface-card order-3 p-5 lg:order-none">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Project Progress
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Task completion (done / total tasks) and budget paid ratio per project
              </p>
            </div>
            <Link
              to="/projects"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {projectsQuery.isError ? (
            <ErrorAlert
              error={projectsQuery.error}
              title="Failed to load projects"
              onRetry={() => projectsQuery.refetch()}
            />
          ) : projectsQuery.isLoading || tasksMultiQuery.isLoading ? (
            <div className="space-y-3">
              <SkeletonBlock className="h-16 w-full" />
              <SkeletonBlock className="h-16 w-full" />
              <SkeletonBlock className="h-16 w-full" />
            </div>
          ) : projectProgressRows.length === 0 ? (
            <EmptyState message="No projects found yet." />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {projectProgressRows.map(
                ({
                  project,
                  doneCount,
                  totalTasks,
                  budget,
                  paid,
                  hasBudget,
                  budgetPaidPct,
                }) => (
                  <div key={project.id} className="py-3.5 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          to={`/projects/${project.id}`}
                          className="font-semibold text-slate-900 hover:text-brand-700 hover:underline dark:text-white dark:hover:text-brand-300"
                        >
                          <span className="mr-1.5 font-mono text-xs text-brand-700 dark:text-brand-300">
                            {project.projectCode}
                          </span>
                          {project.name}
                        </Link>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {project.clientName} • Mgr: {project.projectManagerName}
                        </div>
                      </div>
                      <Badge value={project.status} />
                    </div>

                    <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                      <ProgressBar
                        value={doneCount}
                        max={totalTasks > 0 ? totalTasks : 1}
                        tone="brand"
                        label={`Task completion (${doneCount}/${totalTasks} done)`}
                        showPercent={totalTasks > 0}
                      />
                      {hasBudget ? (
                        <ProgressBar
                          value={paid}
                          max={budget}
                          tone={budgetPaidPct >= 95 ? 'amber' : 'emerald'}
                          label={`Budget paid (${formatCurrency(paid, project.currency)} / ${formatCurrency(budget, project.currency)})`}
                          showPercent
                        />
                      ) : (
                        <div className="flex items-center text-[11px] text-slate-500 dark:text-slate-400">
                          Budget paid: No fixed budget set ({formatEnumLabel(project.billingType)})
                        </div>
                      )}
                    </div>
                  </div>
                ),
              )}
            </div>
          )}
        </section>

        {/* Kanban Snapshot (mobile order-4 per spec) */}
        <section className="surface-card order-4 p-5 lg:order-none">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Kanban Snapshot
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Top cards per core stage — drag or use dropdowns to update status
              </p>
            </div>
            <Link
              to="/tasks"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300"
            >
              View full board
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {tasksMultiQuery.isError ? (
            <ErrorAlert
              error={tasksMultiQuery.error}
              title="Failed to load project tasks"
              onRetry={() => tasksMultiQuery.refetchAll()}
            />
          ) : (
            <Suspense fallback={<SkeletonBlock className="h-64 w-full" />}>
              <KanbanBoard
                tasks={scopedKanbanTasks}
                columns={COMPACT_KANBAN_COLUMNS}
                projectNameById={projectNameById}
                loading={projectsQuery.isLoading || tasksMultiQuery.isLoading}
                compact
                maxPerColumn={3}
                columnTotals={kanbanColumnTotals}
                canUpdate={canUpdateTasks}
                canDelete={canManageProjects}
                updatingTaskId={updatingTaskId}
                onStatusChange={(task, nextStatus) =>
                  taskStatusMutation.mutate({ task, nextStatus })
                }
                onEdit={(task) => {
                  setEditingTask(task);
                  setTaskModalOpen(true);
                }}
                onDelete={(task) => setDeleteTaskTarget(task)}
              />
            </Suspense>
          )}
        </section>

        {/* Lazy-loaded Tasks Donut & Budget vs Invoiced vs Paid Bar Chart (mobile order-7) */}
        <div className="order-7 lg:order-none">
          <Suspense
            fallback={
              <div className="grid gap-5 lg:grid-cols-2">
                <SkeletonChart />
                <SkeletonChart />
              </div>
            }
          >
            <PmCharts
              tasks={allTasks}
              projects={allProjects}
              tasksLoading={projectsQuery.isLoading || tasksMultiQuery.isLoading}
              projectsLoading={projectsQuery.isLoading}
            />
          </Suspense>
        </div>

        {/* Team Members & Today's Attendance Status (mobile order-8) */}
        {canReadUsers && (
          <section className="surface-card order-8 p-5 lg:order-none">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  {teamRoster.isDirectReports ? 'My Reporting Team' : 'Team Attendance Snapshot'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {teamRoster.totalCount} active member(s) • status from today&apos;s attendance log
                </p>
              </div>
              <Link
                to="/admin/users"
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300"
              >
                Team directory
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {usersQuery.isError ? (
              <ErrorAlert
                error={usersQuery.error}
                title="Unable to load team members"
                onRetry={() => usersQuery.refetch()}
              />
            ) : usersQuery.isLoading || todayTeamAttQuery.isLoading ? (
              <div className="space-y-2.5">
                <SkeletonBlock className="h-12 w-full" />
                <SkeletonBlock className="h-12 w-full" />
                <SkeletonBlock className="h-12 w-full" />
              </div>
            ) : teamRoster.members.length === 0 ? (
              <EmptyState message="No active employees found." />
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {teamRoster.members.map((member) => {
                  const attRec = attendanceByEmployeeId.get(member.id);
                  const attBadge = getAttendanceStatusBadge(attRec);
                  const initials = member.fullName
                    .split(/\s+/)
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((p) => p[0]?.toUpperCase() || '')
                    .join('');

                  return (
                    <div
                      key={member.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700 dark:bg-brand-900/60 dark:text-brand-200">
                          {initials || 'EM'}
                        </div>
                        <div className="min-w-0">
                          <Link
                            to={`/hr/employees/${member.id}`}
                            className="block truncate text-sm font-semibold text-slate-900 hover:text-brand-700 hover:underline dark:text-white dark:hover:text-brand-300"
                          >
                            {member.fullName}
                          </Link>
                          <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                            {member.designation ||
                              member.roles[0]?.replace('ROLE_', '').replace(/_/g, ' ') ||
                              'Team Member'}
                            {member.departmentCode ? ` • ${member.departmentCode}` : ''}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${attBadge.cls}`}
                      >
                        {attBadge.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Right Rail (mobile order-6 per spec; desktop right 4 columns) */}
      <aside className="order-6 space-y-5 lg:order-5 lg:col-span-4">
        {/* PM Own Leave Balance + Today's Check-In */}
        <section className="surface-card p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                My Attendance &amp; Leave
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Today&apos;s shift check-in &amp; leave balance ({currentYear})
              </p>
            </div>
            <Link
              to="/attendance"
              className="text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300"
            >
              Details
            </Link>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-800/50">
              <div className="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                Leave Pool
              </div>
              <div className="mt-0.5 font-display text-lg font-bold text-slate-900 dark:text-white">
                {myBalanceQuery.data?.availableDays ?? 0}d
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {myBalanceQuery.data?.pendingDays ?? 0}d pending
              </div>
            </div>
            <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-800/50">
              <div className="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                Today Status
              </div>
              <div className="mt-1">
                {todayMyAtt ? (
                  <Badge value={todayMyAtt.status} />
                ) : (
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Not Checked In
                  </span>
                )}
              </div>
              {todayMyAtt?.checkInAt && (
                <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  {todayMyAtt.workHours}h logged
                </div>
              )}
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <select
              aria-label="Work mode for check-in"
              value={checkInMode}
              onChange={(e) => setCheckInMode(e.target.value as WorkMode)}
              className="input-field w-28 py-1.5 text-xs"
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
                {checkInMutation.isPending ? 'Checking in...' : 'Check In'}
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
                {checkOutMutation.isPending ? 'Checking out...' : 'Check Out'}
              </Button>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Completed today
              </span>
            )}
          </div>
        </section>

        {/* Pending Approvals Inbox (Leaves & Regularizations) */}
        {canApproveLeave && (
          <ApprovalList
            title="Pending Approvals"
            subtitle="Leaves and attendance regularizations"
            tabs={[
              { key: 'leaves', label: 'Leaves', count: pendingLeaves.length },
              { key: 'regularizations', label: 'Regularizations', count: pendingRegs.length },
            ]}
            activeTab={approvalTab}
            onTabChange={(k) => setApprovalTab(k as 'leaves' | 'regularizations')}
            items={approvalItems}
            loading={
              approvalTab === 'leaves' ? pendingLeavesQuery.isLoading : pendingRegsQuery.isLoading
            }
            error={
              approvalTab === 'leaves' ? pendingLeavesQuery.error : pendingRegsQuery.error
            }
            onRetry={() =>
              approvalTab === 'leaves'
                ? pendingLeavesQuery.refetch()
                : pendingRegsQuery.refetch()
            }
            viewAllTo={approvalTab === 'leaves' ? '/leaves?tab=team' : '/attendance?tab=team-reg'}
            viewAllLabel="Open full queue"
          />
        )}

        {/* Overdue Invoices Watchlist */}
        {canReadBilling && (
          <section className="surface-card p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileWarning className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Overdue Invoices ({overdueInvoices.length})
                </h2>
              </div>
              <Link
                to="/invoices"
                className="text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300"
              >
                All invoices
              </Link>
            </div>

            {overdueInvoicesQuery.isLoading ? (
              <div className="space-y-2">
                <SkeletonBlock className="h-12 w-full" />
                <SkeletonBlock className="h-12 w-full" />
              </div>
            ) : overdueInvoices.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No overdue client invoices right now.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {overdueInvoices.slice(0, 4).map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-mono font-semibold text-slate-900 dark:text-white">
                        {inv.invoiceNumber}
                      </div>
                      <div className="truncate text-slate-500 dark:text-slate-400">
                        {inv.projectCode} • Due {formatDate(inv.dueDate)}
                      </div>
                    </div>
                    <div className="text-right font-mono font-bold text-rose-700 dark:text-rose-400">
                      {formatCurrency(inv.balanceDue, inv.currency)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Upcoming Holidays */}
        <section className="surface-card p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarRange className="h-4 w-4 text-brand-700 dark:text-brand-300" />
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Upcoming Holidays
              </h2>
            </div>
            <Link
              to="/holidays"
              className="text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300"
            >
              Calendar
            </Link>
          </div>
          {holidaysQuery.isLoading ? (
            <SkeletonBlock className="h-20 w-full" />
          ) : upcomingHolidays.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No upcoming holidays left in {currentYear}.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
              {upcomingHolidays.map((h) => (
                <li
                  key={h.id}
                  className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0"
                >
                  <span className="truncate font-semibold text-slate-800 dark:text-slate-100">
                    {h.name}
                  </span>
                  <span className="shrink-0 font-mono text-slate-500 dark:text-slate-400">
                    {formatDate(h.holidayDate)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Upcoming Meetings (GET /api/v1/meetings/upcoming) */}
        <section className="surface-card p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-slate-900">Upcoming Meetings</h2>
          </div>
          {meetingsQuery.isLoading ? (
            <SkeletonBlock className="h-20 w-full" />
          ) : (meetingsQuery.data ?? []).length === 0 ? (
            <p className="text-xs text-slate-500">No upcoming meetings scheduled.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {(meetingsQuery.data ?? []).slice(0, 4).map((m) => (
                <li key={m.id} className="rounded border border-slate-200 bg-slate-50 px-3 py-2">
                  <div className="font-semibold text-slate-900">{m.title}</div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    {m.startTime.replace('T', ' ').slice(0, 16)}
                    {m.projectName ? ` • ${m.projectName}` : ''}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </aside>

      {/* Shared Modals */}
      {projectModalOpen && (
        <ProjectFormModal
          open={projectModalOpen}
          editing={null}
          onClose={() => setProjectModalOpen(false)}
        />
      )}

      {clientModalOpen && (
        <ClientFormModal
          open={clientModalOpen}
          editing={null}
          onClose={() => setClientModalOpen(false)}
        />
      )}

      {taskModalOpen && (
        <TaskFormModal
          key={editingTask ? `edit-task-${editingTask.id}` : 'create-task-pm'}
          open={taskModalOpen}
          editing={editingTask}
          projects={allProjects}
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

      {/* Leave Review Modal */}
      <Modal
        open={!!leaveReviewTarget}
        onClose={() => setLeaveReviewTarget(null)}
        title={
          leaveReviewTarget?.decision === 'APPROVED'
            ? 'Approve Leave Request'
            : 'Reject Leave Request'
        }
      >
        {leaveReviewTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              reviewLeaveMutation.mutate({
                id: leaveReviewTarget.item.id,
                status: leaveReviewTarget.decision,
                remark: leaveRemark.trim() || undefined,
              });
            }}
            className="space-y-4"
          >
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {leaveReviewTarget.decision === 'APPROVED' ? 'Approve' : 'Reject'}{' '}
              <strong>{leaveReviewTarget.item.employeeName}</strong>&apos;s{' '}
              <strong>{formatEnumLabel(leaveReviewTarget.item.leaveType)}</strong> request (
              {leaveReviewTarget.item.totalDays}d)?
            </p>
            <FormField label="Reviewer Remark (optional)">
              <textarea
                rows={2}
                maxLength={500}
                value={leaveRemark}
                onChange={(e) => setLeaveRemark(e.target.value)}
                className="input-field"
              />
            </FormField>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setLeaveReviewTarget(null)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant={leaveReviewTarget.decision === 'REJECTED' ? 'danger' : 'primary'}
                disabled={reviewLeaveMutation.isPending}
              >
                {reviewLeaveMutation.isPending
                  ? 'Submitting...'
                  : leaveReviewTarget.decision === 'APPROVED'
                    ? 'Confirm Approve'
                    : 'Confirm Reject'}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Regularization Review Modal */}
      <Modal
        open={!!regReviewTarget}
        onClose={() => setRegReviewTarget(null)}
        title={
          regReviewTarget?.decision === 'APPROVED'
            ? 'Approve Regularization'
            : 'Reject Regularization'
        }
      >
        {regReviewTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              reviewRegMutation.mutate({
                id: regReviewTarget.item.id,
                status: regReviewTarget.decision,
                remark: regRemark.trim() || undefined,
              });
            }}
            className="space-y-4"
          >
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {regReviewTarget.decision === 'APPROVED' ? 'Approve' : 'Reject'} regularization for{' '}
              <strong>{regReviewTarget.item.employeeName}</strong> on{' '}
              <strong>{formatDate(regReviewTarget.item.workDate)}</strong> (
              {regReviewTarget.item.requestedHours}h)?
            </p>
            <FormField label="Reviewer Remark (optional)">
              <textarea
                rows={2}
                maxLength={500}
                value={regRemark}
                onChange={(e) => setRegRemark(e.target.value)}
                className="input-field"
              />
            </FormField>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setRegReviewTarget(null)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant={regReviewTarget.decision === 'REJECTED' ? 'danger' : 'primary'}
                disabled={reviewRegMutation.isPending}
              >
                {reviewRegMutation.isPending
                  ? 'Submitting...'
                  : regReviewTarget.decision === 'APPROVED'
                    ? 'Confirm Approve'
                    : 'Confirm Reject'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
