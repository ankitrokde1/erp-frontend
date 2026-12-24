import { Suspense, lazy, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  Clock,
  Headphones,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  Megaphone,
  Phone,
  Search,
  Ticket,
  Timer,
} from 'lucide-react';
import { clientsApi } from '../../api/clients.api';
import { hrApi } from '../../api/hr.api';
import { leavesApi } from '../../api/leaves.api';
import { meetingsApi } from '../../api/meetings.api';
import { projectsApi } from '../../api/projects.api';
import { supportApi } from '../../api/support.api';
import { tasksApi } from '../../api/tasks.api';
import { timesheetsApi } from '../../api/timesheets.api';
import { QuickLogHoursModal } from '../../components/tasks/QuickLogHoursModal';
import { TaskFormModal } from '../../components/tasks/TaskFormModal';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { KpiTile } from '../../components/ui/KpiTile';
import { SkeletonBlock, SkeletonChart, SkeletonKpiGrid } from '../../components/ui/Skeleton';
import { TASK_PRIORITIES, TASK_STATUSES, formatEnumLabel } from '../../constants/enums';
import { useAuth } from '../../context/authContextValue';
import { useToast } from '../../context/toastContextValue';
import { useAllPages } from '../../hooks/useAllPages';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import type { TaskPriority, TaskResponse, TaskStatus, WorkMode } from '../../types/erp';
import { getLocalTodayIso } from '../../utils/date';
import { formatDate, formatDateTime, parseApiError } from '../../utils/format';

const SupportCharts = lazy(() => import('../../components/charts/SupportCharts'));

function getTimeGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function getDueHighlight(
  dueDate: string | null,
  status: TaskStatus,
  todayIso: string,
): { label: string; className: string } {
  if (status === 'DONE') {
    return {
      label: 'Resolved',
      className: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    };
  }
  if (!dueDate) {
    return {
      label: 'No due date',
      className: 'border-slate-200 bg-slate-50 text-slate-600',
    };
  }
  if (dueDate < todayIso) {
    return {
      label: `Past due (${formatDate(dueDate)})`,
      className: 'border-rose-200 bg-rose-50 text-rose-700',
    };
  }
  if (dueDate === todayIso) {
    return {
      label: 'Due today',
      className: 'border-amber-200 bg-amber-50 text-amber-800',
    };
  }
  return {
    label: `Due ${formatDate(dueDate)}`,
    className: 'border-slate-200 bg-slate-50 text-slate-600',
  };
}

export default function SupportDashboardPage() {
  const { user, hasPermission } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();

  const todayIso = getLocalTodayIso();
  const currentYear = new Date().getFullYear();
  const monthPrefix = todayIso.slice(0, 7);

  const canReadClients = hasPermission('CLIENT_READ');
  const canReadProjects = hasPermission('PROJECT_READ');

  const [workMode, setWorkMode] = useState<WorkMode>('OFFICE');
  const [ticketStatusFilter, setTicketStatusFilter] = useState<TaskStatus | ''>('');
  const [ticketPriorityFilter, setTicketPriorityFilter] = useState<TaskPriority | ''>('');
  const [ticketSearch, setTicketSearch] = useState('');
  const [clientSearch, setClientSearch] = useState('');
  const [updatingTaskId, setUpdatingTaskId] = useState<number | null>(null);

  const debouncedTicketSearch = useDebouncedValue(ticketSearch, 250).trim().toLowerCase();
  const debouncedClientSearch = useDebouncedValue(clientSearch, 250).trim().toLowerCase();

  const [ticketModalOpen, setTicketModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskResponse | null>(null);
  const [logHoursTask, setLogHoursTask] = useState<TaskResponse | null>(null);

  // Real API queries (clients, timesheets, attendance, balance, holidays, announcements)
  const projectsQuery = useAllPages(
    ['projects', 'support-assigned-all'],
    (p, s) => projectsApi.list({ page: p, size: s }),
    { enabled: canReadProjects, staleTime: 60_000 },
  );

  const clientsQuery = useAllPages(
    ['clients', 'support-lookup-all'],
    (p, s) => clientsApi.list({ page: p, size: s }),
    { enabled: canReadClients, staleTime: 60_000 },
  );

  const myTimesheetsQuery = useAllPages(
    ['timesheets', 'my', 'all'],
    (p, s) => timesheetsApi.listMy({ page: p, size: s }),
    { staleTime: 30_000 },
  );

  const myAttendanceQuery = useQuery({
    queryKey: ['hr', 'attendance', 'my', 'support-today'],
    queryFn: () => hrApi.listMyAttendance({ page: 0, size: 15 }),
    staleTime: 30_000,
  });

  const leaveBalanceQuery = useQuery({
    queryKey: ['leaves', 'balance', currentYear],
    queryFn: () => leavesApi.getMyBalance(currentYear),
    staleTime: 60_000,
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

  // Real API queries (including team support queue via /tasks/qa-queue, SLA, and meetings)
  const myTasksQuery = useAllPages(
    ['tasks', 'my', 'all'],
    (p, s) => tasksApi.listMy({ page: p, size: s }),
    { staleTime: 30_000 },
  );

  const supportQueueQuery = useQuery({
    queryKey: ['tasks', 'support-team-queue'],
    queryFn: () => tasksApi.listQaQueue({ page: 0, size: 50 }),
    staleTime: 30_000,
  });

  const slaPoliciesQuery = useQuery({
    queryKey: ['support', 'sla-policies'],
    queryFn: supportApi.getSlaPolicies,
    staleTime: 60_000,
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
      showToast('Checked in for your support shift.', 'success');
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

  const updateStatusMutation = useMutation({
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
    onSuccess: (_res, vars) => {
      showToast(`Ticket moved to ${formatEnumLabel(vars.nextStatus)}.`, 'success');
      void qc.invalidateQueries({ queryKey: ['tasks'] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(ctx.key, ctx.prev);
      showToast(parseApiError(err).message, 'error');
    },
    onSettled: () => setUpdatingTaskId(null),
  });

  // Derived real metrics (merged myTasks + team support tickets deduped by ID)
  const allTasks = useMemo(() => {
    const map = new Map<number, TaskResponse>();
    for (const t of myTasksQuery.data ?? []) map.set(t.id, t);
    for (const t of supportQueueQuery.data?.content ?? []) {
      if (t.taskType === 'SUPPORT_TICKET' && !map.has(t.id)) {
        map.set(t.id, t);
      }
    }
    return Array.from(map.values());
  }, [myTasksQuery.data, supportQueueQuery.data?.content]);
  const allTickets = useMemo(() => {
    const priorityRank: Record<TaskPriority, number> = {
      CRITICAL: 0,
      HIGH: 1,
      MEDIUM: 2,
      LOW: 3,
    };
    return allTasks
      .filter((t) => t.taskType === 'SUPPORT_TICKET')
      .sort((a, b) => {
        if (a.status === 'DONE' && b.status !== 'DONE') return 1;
        if (a.status !== 'DONE' && b.status === 'DONE') return -1;
        return priorityRank[a.priority] - priorityRank[b.priority];
      });
  }, [allTasks]);

  const openTickets = useMemo(
    () => allTickets.filter((t) => t.status !== 'DONE'),
    [allTickets],
  );

  const urgentTicketsCount = useMemo(
    () => openTickets.filter((t) => t.dueDate && t.dueDate <= todayIso).length,
    [openTickets, todayIso],
  );

  const overdueTicketsCount = useMemo(
    () => openTickets.filter((t) => t.dueDate && t.dueDate < todayIso).length,
    [openTickets, todayIso],
  );

  const filteredTickets = useMemo(
    () =>
      allTickets.filter((t) => {
        if (ticketStatusFilter && t.status !== ticketStatusFilter) return false;
        if (ticketPriorityFilter && t.priority !== ticketPriorityFilter) return false;
        if (debouncedTicketSearch) {
          const hay = `${t.taskKey} ${t.title} ${t.projectCode} ${t.description ?? ''}`.toLowerCase();
          if (!hay.includes(debouncedTicketSearch)) return false;
        }
        return true;
      }),
    [allTickets, ticketStatusFilter, ticketPriorityFilter, debouncedTicketSearch],
  );

  const filteredClients = useMemo(() => {
    const list = clientsQuery.data ?? [];
    if (!debouncedClientSearch) return list.slice(0, 6);
    return list
      .filter((c) => {
        const hay = `${c.clientCode} ${c.companyName} ${c.contactPerson} ${c.contactEmail} ${c.industry ?? ''}`.toLowerCase();
        return hay.includes(debouncedClientSearch);
      })
      .slice(0, 8);
  }, [clientsQuery.data, debouncedClientSearch]);

  const supportHoursThisMonth = useMemo(() => {
    const rows = (myTimesheetsQuery.data ?? []).filter((t) => t.workDate.startsWith(monthPrefix));
    return Number(rows.reduce((sum, r) => sum + (Number(r.hoursLogged) || 0), 0).toFixed(1));
  }, [myTimesheetsQuery.data, monthPrefix]);

  const todayRecord = useMemo(
    () => (myAttendanceQuery.data?.content ?? []).find((r) => r.workDate === todayIso) ?? null,
    [myAttendanceQuery.data, todayIso],
  );

  const upcomingHolidays = useMemo(
    () =>
      (holidaysQuery.data ?? [])
        .filter((h) => h.holidayDate >= todayIso)
        .sort((a, b) => a.holidayDate.localeCompare(b.holidayDate))
        .slice(0, 3),
    [holidaysQuery.data, todayIso],
  );

  const pinnedAnnouncements = useMemo(
    () =>
      [...(announcementsQuery.data ?? [])]
        .sort((a, b) => Number(b.pinned) - Number(a.pinned))
        .slice(0, 3),
    [announcementsQuery.data],
  );

  const primaryError = myTasksQuery.error || myTimesheetsQuery.error;
  const projectOptions = projectsQuery.data ?? [];
  const canCreateTicket = canReadProjects && projectOptions.length > 0;

  return (
    <div className="space-y-6">
      {/* Top Support Desk Strip */}
      <section className="surface-card relative overflow-hidden p-5 sm:p-6">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-brand-600"
          aria-hidden="true"
        />
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-semibold text-brand-700">
                <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
                Support Desk
              </span>
              <span className="text-xs font-medium text-slate-500">{formatDate(todayIso)}</span>
              {overdueTicketsCount > 0 ? (
                <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                  {overdueTicketsCount} due date breached
                </span>
              ) : null}
            </div>
            <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-slate-900">
              {getTimeGreeting()}, {user?.fullName?.split(' ')[0] ?? 'Executive'}
            </h1>
            <p className="mt-0.5 text-sm text-slate-600">
              Manage assigned client tickets, track due dates, and look up client contacts in one desk.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
              <Badge value="COMPLETED" label="Shift Completed" />
            )}

            <Button
              size="sm"
              disabled={!canCreateTicket}
              title={
                !canCreateTicket
                  ? 'Requires an assigned active project to attach a ticket.'
                  : 'Create a new SUPPORT_TICKET task'
              }
              onClick={() => {
                setEditingTask(null);
                setTicketModalOpen(true);
              }}
            >
              <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
              New Ticket
            </Button>

            {openTickets[0] ? (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setLogHoursTask(openTickets[0])}
              >
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                Log Hours
              </Button>
            ) : null}
          </div>
        </div>
      </section>

      {primaryError ? (
        <ErrorAlert
          error={primaryError}
          title="Unable to load support queue"
          onRetry={() => {
            void myTasksQuery.refetch();
            void myTimesheetsQuery.refetch();
          }}
        />
      ) : null}

      {/* KPI Row */}
      {myTasksQuery.isLoading && !myTasksQuery.data ? (
        <SkeletonKpiGrid count={4} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiTile
            label="My Open Tickets"
            value={openTickets.length}
            sub={`${allTickets.filter((t) => t.status === 'DONE').length} resolved of ${allTickets.length}`}
            icon={Ticket}
            tone="brand"
          />
          <KpiTile
            label="Due Today / Overdue"
            value={urgentTicketsCount}
            sub={
              overdueTicketsCount > 0
                ? `${overdueTicketsCount} past due date`
                : 'Based on ticket dueDate field'
            }
            icon={AlertTriangle}
            tone={urgentTicketsCount > 0 ? 'rose' : 'emerald'}
          />
          <KpiTile
            label="Support Hours (Month)"
            value={`${supportHoursThisMonth}h`}
            sub={`Logged in ${monthPrefix}`}
            icon={Clock}
            tone="accent"
          />
          <KpiTile
            label="Leave Balance"
            value={leaveBalanceQuery.data ? `${leaveBalanceQuery.data.availableDays}d` : '—'}
            sub={
              leaveBalanceQuery.data
                ? `${leaveBalanceQuery.data.pendingDays}d pending`
                : 'Available annual days'
            }
            icon={CalendarDays}
            tone="emerald"
          />
        </div>
      )}

      {/* Main Ticket Desk + Right Rail */}
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          {/* My Support Tickets */}
          <section className="surface-card p-5">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  My Support Tickets
                </h2>
                <p className="text-xs text-slate-500">
                  Assigned <code className="rounded bg-slate-100 px-1 py-0.5 text-[11px]">SUPPORT_TICKET</code> items sorted by priority with due-date SLA alerts.
                </p>
              </div>
              <Link
                to="/tasks"
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
              >
                Full Task Board <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="mb-4 flex flex-wrap items-center gap-2">
              <div className="relative min-w-[180px] flex-1">
                <Search
                  className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={ticketSearch}
                  onChange={(e) => setTicketSearch(e.target.value)}
                  placeholder="Search ticket key, title, project..."
                  aria-label="Search my tickets"
                  className="h-8.5 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-xs text-slate-700 focus:border-brand-600 focus:outline-none"
                />
              </div>
              <select
                aria-label="Filter tickets by priority"
                value={ticketPriorityFilter}
                onChange={(e) => setTicketPriorityFilter(e.target.value as TaskPriority | '')}
                className="h-8.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-brand-600 focus:outline-none"
              >
                <option value="">All Priorities</option>
                {TASK_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {formatEnumLabel(p)}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter tickets by status"
                value={ticketStatusFilter}
                onChange={(e) => setTicketStatusFilter(e.target.value as TaskStatus | '')}
                className="h-8.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-brand-600 focus:outline-none"
              >
                <option value="">All Statuses</option>
                {TASK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {formatEnumLabel(s)}
                  </option>
                ))}
              </select>
            </div>

            {myTasksQuery.isLoading ? (
              <SkeletonBlock className="h-36 w-full" />
            ) : filteredTickets.length === 0 ? (
              <EmptyState
                message={allTickets.length === 0 ? 'No assigned support tickets' : 'No matching tickets'}
                description={
                  allTickets.length === 0
                    ? 'Tickets assigned to you with task type SUPPORT_TICKET will appear here.'
                    : 'Clear filters to view all your tickets.'
                }
              />
            ) : (
              <div className="space-y-2.5">
                {filteredTickets.slice(0, 10).map((ticket) => {
                  const due = getDueHighlight(ticket.dueDate, ticket.status, todayIso);
                  const isBusy = updatingTaskId === ticket.id;
                  return (
                    <div
                      key={ticket.id}
                      className="flex flex-col gap-3 rounded-xl border border-slate-200/90 bg-white p-3.5 transition-colors hover:border-brand-300 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[11px] font-semibold text-slate-500">
                            {ticket.taskKey}
                          </span>
                          <Badge value={ticket.priority} />
                          <span
                            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${due.className}`}
                          >
                            {due.label}
                          </span>
                          <span className="text-[11px] text-slate-400">{ticket.projectCode}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTask(ticket);
                            setTicketModalOpen(true);
                          }}
                          className="mt-1 block truncate text-left text-sm font-semibold text-slate-900 hover:text-brand-700 hover:underline"
                        >
                          {ticket.title}
                        </button>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                        <select
                          aria-label={`Change status for ${ticket.taskKey}`}
                          value={ticket.status}
                          disabled={isBusy}
                          onChange={(e) =>
                            updateStatusMutation.mutate({
                              task: ticket,
                              nextStatus: e.target.value as TaskStatus,
                            })
                          }
                          className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs font-medium text-slate-700 focus:border-brand-600 focus:outline-none disabled:opacity-50"
                        >
                          {TASK_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {formatEnumLabel(s)}
                            </option>
                          ))}
                        </select>

                        {ticket.status !== 'DONE' ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={isBusy}
                            onClick={() =>
                              updateStatusMutation.mutate({ task: ticket, nextStatus: 'DONE' })
                            }
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                            Resolve
                          </Button>
                        ) : null}

                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setLogHoursTask(ticket)}
                          aria-label={`Log hours on ${ticket.taskKey}`}
                        >
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          Log
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Lazy-loaded Support Charts */}
          <Suspense fallback={<SkeletonChart />}>
            <SupportCharts tasks={allTasks} loading={myTasksQuery.isLoading} />
          </Suspense>

          {/* Client Quick Lookup (Read-only) */}
          <section className="surface-card p-5">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Client Quick Lookup
                </h2>
                <p className="text-xs text-slate-500">
                  Read-only contact directory across all active &amp; paused client accounts.
                </p>
              </div>
              {canReadClients ? (
                <Link
                  to="/clients"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
                >
                  Open Directory <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              ) : null}
            </div>

            {!canReadClients ? (
              <EmptyState
                message="Client lookup unavailable"
                description="CLIENT_READ permission is required to view client contacts."
              />
            ) : (
              <>
                <div className="relative mb-3">
                  <Search
                    className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={clientSearch}
                    onChange={(e) => setClientSearch(e.target.value)}
                    placeholder="Find client by company, code, contact person, or email..."
                    aria-label="Search client directory"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-xs text-slate-700 focus:border-brand-600 focus:outline-none"
                  />
                </div>

                {clientsQuery.isLoading ? (
                  <SkeletonBlock className="h-32 w-full" />
                ) : clientsQuery.error ? (
                  <ErrorAlert
                    error={clientsQuery.error}
                    title="Unable to load clients"
                    onRetry={() => void clientsQuery.refetch()}
                  />
                ) : filteredClients.length === 0 ? (
                  <EmptyState
                    message="No matching clients"
                    description="Try searching with another company name or contact."
                  />
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {filteredClients.map((client) => (
                      <div
                        key={client.id}
                        className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-3.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900">
                              {client.companyName}
                            </p>
                            <p className="text-[11px] font-medium text-slate-500">
                              {client.clientCode}
                              {client.industry ? ` • ${client.industry}` : ''}
                            </p>
                          </div>
                          <Badge value={client.status} />
                        </div>
                        <div className="mt-2.5 space-y-1 text-xs text-slate-600">
                          <p className="font-medium text-slate-800">{client.contactPerson}</p>
                          <a
                            href={`mailto:${client.contactEmail}`}
                            className="flex items-center gap-1.5 text-brand-700 hover:underline"
                          >
                            <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span className="truncate">{client.contactEmail}</span>
                          </a>
                          {client.contactPhone ? (
                            <p className="flex items-center gap-1.5">
                              <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                              <span>{client.contactPhone}</span>
                            </p>
                          ) : null}
                          {client.billingAddress ? (
                            <p className="flex items-start gap-1.5 text-[11px] text-slate-500">
                              <MapPin className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
                              <span className="line-clamp-1">{client.billingAddress}</span>
                            </p>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </section>
        </div>

        {/* Right Rail */}
        <aside className="space-y-5">
          {/* Live SLA Policy Targets */}
          <section className="surface-card p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Timer className="h-4 w-4 text-brand-600" aria-hidden="true" />
                <h2 className="font-display text-sm font-bold text-slate-900">SLA Policy Targets</h2>
              </div>
            </div>
            {slaPoliciesQuery.isLoading ? (
              <SkeletonBlock className="h-28 w-full" />
            ) : slaPoliciesQuery.isError ? (
              <ErrorAlert
                error={slaPoliciesQuery.error}
                title="Unable to load SLA policies"
                onRetry={() => void slaPoliciesQuery.refetch()}
              />
            ) : (slaPoliciesQuery.data ?? []).length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 p-3 text-xs text-slate-500">
                No SLA policies configured.
              </p>
            ) : (
              <div className="space-y-2">
                {(slaPoliciesQuery.data ?? []).map((sla) => {
                  const pct = Math.round(sla.actualCompliancePercent);
                  return (
                    <div
                      key={sla.id}
                      className="flex items-center justify-between rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">
                          {formatEnumLabel(sla.priority)}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          First response {sla.firstResponseMinutes}m • Resolve {sla.resolutionHours}h
                          {sla.totalTickets > 0
                            ? ` • ${sla.breachedTickets}/${sla.totalTickets} breached`
                            : ''}
                        </p>
                      </div>
                      <Badge
                        value={pct >= sla.targetCompliancePercent ? 'ACTIVE' : 'PENDING'}
                        label={`${pct}% SLA`}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Shift Attendance Status */}
          <section className="surface-card p-5">
            <h2 className="font-display text-sm font-bold text-slate-900">Today&apos;s Attendance</h2>
            <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
              {todayRecord ? (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Badge value={todayRecord.status} />
                    <Badge value={todayRecord.workMode} />
                  </div>
                  <p className="text-slate-500">
                    In:{' '}
                    <span className="font-medium text-slate-800">
                      {todayRecord.checkInAt ? formatDateTime(todayRecord.checkInAt) : '—'}
                    </span>
                  </p>
                  <p className="text-slate-500">
                    Out:{' '}
                    <span className="font-medium text-slate-800">
                      {todayRecord.checkOutAt ? formatDateTime(todayRecord.checkOutAt) : '—'}
                    </span>
                  </p>
                </div>
              ) : (
                <p className="text-slate-500">Not checked in yet today.</p>
              )}
            </div>
          </section>

          {/* Live Upcoming Syncs (GET /api/v1/meetings/upcoming) */}
          <section className="surface-card p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-slate-900">Upcoming Syncs</h2>
            </div>
            {meetingsQuery.isLoading ? (
              <SkeletonBlock className="h-24 w-full" />
            ) : meetingsQuery.isError ? (
              <ErrorAlert
                error={meetingsQuery.error}
                title="Unable to load syncs"
                onRetry={() => void meetingsQuery.refetch()}
              />
            ) : (meetingsQuery.data ?? []).length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 p-3 text-xs text-slate-500">
                No upcoming meetings scheduled.
              </p>
            ) : (
              <div className="space-y-2">
                {(meetingsQuery.data ?? []).slice(0, 4).map((m) => (
                  <div
                    key={m.id}
                    className="rounded-lg border border-slate-200/80 bg-slate-50/60 p-2.5 text-xs"
                  >
                    <p className="font-semibold text-slate-900">{m.title}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {formatDateTime(m.startTime)}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {m.organizerName}
                      {m.projectName ? ` • ${m.projectName}` : ''}
                    </p>
                    {m.meetingLink ? (
                      <a
                        href={m.meetingLink}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-block text-[11px] font-semibold text-brand-700 hover:underline"
                      >
                        Join link
                      </a>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Holidays & Pinned Announcements (Real) */}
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
              {pinnedAnnouncements.length === 0 ? (
                <p className="text-xs text-slate-500">No active announcements.</p>
              ) : (
                <div className="space-y-2">
                  {pinnedAnnouncements.map((a) => (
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

      {/* Modals */}
      <TaskFormModal
        open={ticketModalOpen}
        editing={editingTask}
        projects={projectOptions}
        defaultProjectId={projectOptions[0]?.id}
        defaultTaskType="SUPPORT_TICKET"
        defaultPriority="HIGH"
        defaultStatus="TODO"
        onClose={() => {
          setTicketModalOpen(false);
          setEditingTask(null);
        }}
      />

      <QuickLogHoursModal
        open={Boolean(logHoursTask)}
        task={logHoursTask}
        onClose={() => setLogHoursTask(null)}
      />
    </div>
  );
}
