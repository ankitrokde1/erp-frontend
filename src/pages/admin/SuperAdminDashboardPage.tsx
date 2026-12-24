import { Suspense, lazy } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  CalendarDays,
  CheckSquare,
  Clock,
  FileText,
  FolderKanban,
  IndianRupee,
  Megaphone,
  ScrollText,
  Shield,
  Users,
  Wallet,
} from 'lucide-react';
import { adminApi } from '../../api/admin.api';
import { dashboardApi } from '../../api/dashboard.api';
import { hrApi } from '../../api/hr.api';
import { invoicesApi } from '../../api/invoices.api';
import { leavesApi } from '../../api/leaves.api';
import { projectsApi } from '../../api/projects.api';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { StaggerGrid, StaggerItem } from '../../components/ui/Motion';
import { PageHeader } from '../../components/ui/PageHeader';
import { SkeletonChart, SkeletonKpiGrid, SkeletonTable } from '../../components/ui/Skeleton';
import { StatCard } from '../../components/ui/StatCard';
import { useAuth } from '../../context/authContextValue';
import { formatCurrency, formatDate, formatDateTime } from '../../utils/format';

const SuperAdminCharts = lazy(() => import('../../components/charts/SuperAdminCharts'));

function formatDeltaText(current: number | null | undefined, prev: number | null | undefined): string {
  if (current == null || prev == null || prev === 0) return '';
  const pct = Math.round(((current - prev) / prev) * 100);
  const sign = pct > 0 ? '+' : '';
  return ` (${sign}${pct}% vs last month)`;
}

export default function SuperAdminDashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const summaryQuery = useQuery({
    queryKey: ['dashboard', 'summary', 'compare-prev'],
    queryFn: () => dashboardApi.getSummaryWithComparison({ comparePreviousMonth: true }),
  });

  const pendingLeavesQuery = useQuery({
    queryKey: ['leaves', 'team', 'dashboard-pending'],
    queryFn: () => leavesApi.listAll({ status: 'PENDING', page: 0, size: 5 }),
  });

  const pendingRegsQuery = useQuery({
    queryKey: ['hr', 'attendance', 'reg', 'dashboard-pending'],
    queryFn: () => hrApi.listAllRegularizations({ status: 'PENDING', page: 0, size: 5 }),
  });

  const overdueInvoicesQuery = useQuery({
    queryKey: ['invoices', 'dashboard-overdue'],
    queryFn: () => invoicesApi.list({ status: 'OVERDUE', page: 0, size: 5 }),
  });

  const activeProjectsQuery = useQuery({
    queryKey: ['projects', 'dashboard-active'],
    queryFn: () => projectsApi.list({ status: 'IN_PROGRESS', page: 0, size: 5 }),
  });

  const recentAuditQuery = useQuery({
    queryKey: ['admin', 'audit-logs', 'dashboard-recent'],
    queryFn: () => adminApi.listAuditLogs({ page: 0, size: 6 }),
  });

  const announcementsQuery = useQuery({
    queryKey: ['hr', 'announcements'],
    queryFn: hrApi.listAnnouncements,
  });

  const summary = summaryQuery.data;

  const quickActions = [
    { label: 'Employees', to: '/admin/users', icon: Users },
    { label: 'Roles & RBAC', to: '/admin/roles', icon: Shield },
    { label: 'Clients', to: '/clients', icon: Briefcase },
    { label: 'Projects', to: '/projects', icon: FolderKanban },
    { label: 'Invoices', to: '/invoices', icon: FileText },
    { label: 'Payroll', to: '/payroll', icon: Wallet },
    { label: 'Audit Logs', to: '/admin/audit-logs', icon: ScrollText },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Executive Command Dashboard"
        subtitle={`Welcome back, ${user?.fullName}. Full-organization metrics, financial collections, approvals, and security audit trail.`}
        badge={
          <span className="rounded-full border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700 dark:border-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
            Super Admin
          </span>
        }
      />

      {/* Quick Actions */}
      <div className="flex flex-wrap gap-2">
        {quickActions.map((act) => {
          const Icon = act.icon;
          return (
            <Link
              key={act.to}
              to={act.to}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-brand-300 hover:text-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-brand-600 dark:hover:text-brand-300"
            >
              <Icon className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" />
              {act.label}
            </Link>
          );
        })}
      </div>

      {/* KPI Row */}
      {summaryQuery.isLoading ? (
        <SkeletonKpiGrid count={8} />
      ) : summaryQuery.isError || !summary ? (
        <ErrorAlert
          error={summaryQuery.error}
          title="Unable to load executive summary"
          onRetry={() => summaryQuery.refetch()}
        />
      ) : (
        <>
          <StaggerGrid className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StaggerItem>
              <StatCard
                label="Active Employees"
                value={summary.activeEmployees ?? 0}
                numericValue={summary.activeEmployees ?? 0}
                sub={
                  summary.previousMonth
                    ? `Prev: ${summary.previousMonth.activeEmployees ?? 0}${formatDeltaText(summary.activeEmployees, summary.previousMonth.activeEmployees)}`
                    : undefined
                }
                icon={Users}
                color="text-indigo-600 bg-indigo-50"
                onClick={() => navigate('/admin/users')}
              />
            </StaggerItem>
            <StaggerItem>
              <StatCard
                label="Active Clients"
                value={summary.activeClients ?? 0}
                numericValue={summary.activeClients ?? 0}
                sub={
                  summary.previousMonth
                    ? `Prev: ${summary.previousMonth.activeClients ?? 0}${formatDeltaText(summary.activeClients, summary.previousMonth.activeClients)}`
                    : undefined
                }
                icon={Briefcase}
                color="text-emerald-600 bg-emerald-50"
                onClick={() => navigate('/clients')}
              />
            </StaggerItem>
            <StaggerItem>
              <StatCard
                label="In-Progress Projects"
                value={summary.activeProjects ?? 0}
                numericValue={summary.activeProjects ?? 0}
                sub={`Of ${summary.totalProjects ?? 0} total${formatDeltaText(summary.activeProjects, summary.previousMonth?.activeProjects)}`}
                icon={FolderKanban}
                color="text-blue-600 bg-blue-50"
                onClick={() => navigate('/projects')}
              />
            </StaggerItem>
            <StaggerItem>
              <StatCard
                label="Open Org Tasks"
                value={summary.openTasks ?? 0}
                numericValue={summary.openTasks ?? 0}
                sub={`${summary.blockedTasks ?? 0} blocked task(s)`}
                icon={CheckSquare}
                color="text-sky-600 bg-sky-50"
                onClick={() => navigate('/tasks')}
              />
            </StaggerItem>
            <StaggerItem>
              <StatCard
                label="Total Billed"
                value={formatCurrency(summary.totalBilledAmount)}
                numericValue={summary.totalBilledAmount ?? 0}
                formatter={(v) => formatCurrency(v)}
                sub={`${summary.totalInvoices ?? 0} invoice(s)${formatDeltaText(summary.totalBilledAmount, summary.previousMonth?.totalBilledAmount)}`}
                icon={IndianRupee}
                color="text-brand-600 bg-brand-50"
                onClick={() => navigate('/invoices')}
              />
            </StaggerItem>
            <StaggerItem>
              <StatCard
                label="Total Collected"
                value={formatCurrency(summary.totalCollectedAmount)}
                numericValue={summary.totalCollectedAmount ?? 0}
                formatter={(v) => formatCurrency(v)}
                sub={`Outstanding: ${formatCurrency(summary.totalOutstandingAmount)}${formatDeltaText(summary.totalCollectedAmount, summary.previousMonth?.totalCollectedAmount)}`}
                icon={IndianRupee}
                color="text-emerald-600 bg-emerald-50"
                onClick={() => navigate('/invoices')}
              />
            </StaggerItem>
            <StaggerItem>
              <StatCard
                label="Overdue Invoices"
                value={summary.overdueInvoices ?? 0}
                numericValue={summary.overdueInvoices ?? 0}
                sub="Requires follow-up"
                icon={AlertTriangle}
                color="text-rose-600 bg-rose-50 dark:text-rose-300 dark:bg-rose-950/60"
                onClick={() => navigate('/invoices')}
              />
            </StaggerItem>
            <StaggerItem>
              <StatCard
                label="Pending Leave Requests"
                value={summary.pendingLeaveRequests ?? 0}
                numericValue={summary.pendingLeaveRequests ?? 0}
                sub={`My balance: ${summary.myAvailableLeaveDays ?? 0}d • Logged: ${summary.totalLoggedHours ?? 0}h`}
                icon={CalendarDays}
                color="text-amber-600 bg-amber-50 dark:text-amber-300 dark:bg-amber-950/60"
                onClick={() => navigate('/leaves')}
              />
            </StaggerItem>
          </StaggerGrid>

          {/* Lazy-Loaded Charts Section */}
          <Suspense
            fallback={
              <div className="grid gap-5 lg:grid-cols-3">
                <SkeletonChart />
                <SkeletonChart />
                <SkeletonChart />
              </div>
            }
          >
            <SuperAdminCharts summary={summary} />
          </Suspense>
        </>
      )}

      {/* Queues & Tables Section */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Pending Leave Approvals */}
        <section className="surface-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Pending Leave Approvals
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {pendingLeavesQuery.data?.page?.totalElements ?? 0} pending request(s)
              </p>
            </div>
            <Link
              to="/leaves"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
            >
              Review all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {pendingLeavesQuery.isLoading ? (
            <SkeletonTable rows={4} columns={3} />
          ) : pendingLeavesQuery.isError ? (
            <div className="p-4">
              <ErrorAlert
                error={pendingLeavesQuery.error}
                title="Failed to load pending leaves"
                onRetry={() => pendingLeavesQuery.refetch()}
              />
            </div>
          ) : (pendingLeavesQuery.data?.content || []).length === 0 ? (
            <EmptyState message="No pending leave requests." />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {pendingLeavesQuery.data!.content.map((lr) => (
                <div
                  key={lr.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm"
                >
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">
                      {lr.employeeName}{' '}
                      <span className="font-mono text-xs text-slate-400">({lr.employeeCode})</span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {lr.leaveType} • {formatDate(lr.startDate)} → {formatDate(lr.endDate)} (
                      {lr.totalDays}d)
                    </div>
                  </div>
                  <Badge value={lr.status} />
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Overdue Invoices Watchlist */}
        <section className="surface-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Overdue Invoices
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {overdueInvoicesQuery.data?.page?.totalElements ?? 0} overdue invoice(s)
              </p>
            </div>
            <Link
              to="/invoices"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
            >
              Open billing <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {overdueInvoicesQuery.isLoading ? (
            <SkeletonTable rows={4} columns={3} />
          ) : overdueInvoicesQuery.isError ? (
            <div className="p-4">
              <ErrorAlert
                error={overdueInvoicesQuery.error}
                title="Failed to load overdue invoices"
                onRetry={() => overdueInvoicesQuery.refetch()}
              />
            </div>
          ) : (overdueInvoicesQuery.data?.content || []).length === 0 ? (
            <EmptyState message="No overdue invoices." />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {overdueInvoicesQuery.data!.content.map((inv) => (
                <div
                  key={inv.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm"
                >
                  <div>
                    <div className="font-mono font-semibold text-brand-700 dark:text-brand-400">
                      {inv.invoiceNumber}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {inv.clientName} • Due {formatDate(inv.dueDate)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold text-rose-700 dark:text-rose-400">
                      {formatCurrency(inv.balanceDue, inv.currency)}
                    </div>
                    <Badge value={inv.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Active Projects Budget Progress */}
        <section className="surface-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                In-Progress Projects
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Showing up to 5 of {activeProjectsQuery.data?.page?.totalElements ?? 0} active
                projects
              </p>
            </div>
            <Link
              to="/projects"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
            >
              All projects <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {activeProjectsQuery.isLoading ? (
            <SkeletonTable rows={4} columns={3} />
          ) : activeProjectsQuery.isError ? (
            <div className="p-4">
              <ErrorAlert
                error={activeProjectsQuery.error}
                title="Failed to load active projects"
                onRetry={() => activeProjectsQuery.refetch()}
              />
            </div>
          ) : (activeProjectsQuery.data?.content || []).length === 0 ? (
            <EmptyState message="No projects currently in progress." />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {activeProjectsQuery.data!.content.map((p) => {
                const budget = p.budgetAmount ?? 0;
                const paid = p.paidAmount ?? 0;
                const pct = budget > 0 ? Math.min(100, Math.round((paid / budget) * 100)) : 0;
                return (
                  <div key={p.id} className="space-y-1.5 px-5 py-3">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <div className="min-w-0">
                        <span className="font-mono text-xs font-semibold text-brand-700 dark:text-brand-400">
                          {p.projectCode}
                        </span>{' '}
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {p.name}
                        </span>
                      </div>
                      <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">
                        {p.projectManagerName}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span>
                        Paid: {formatCurrency(paid, p.currency)} /{' '}
                        {formatCurrency(budget, p.currency)}
                      </span>
                      {budget > 0 && <span className="font-semibold">{pct}%</span>}
                    </div>
                    {budget > 0 && (
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Pending Regularizations + Announcements */}
        <section className="surface-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Pending Attendance Regularizations
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {pendingRegsQuery.data?.page?.totalElements ?? 0} awaiting review
              </p>
            </div>
            <Link
              to="/attendance"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
            >
              Review queue <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {pendingRegsQuery.isLoading ? (
            <SkeletonTable rows={3} columns={3} />
          ) : pendingRegsQuery.isError ? (
            <div className="p-4">
              <ErrorAlert
                error={pendingRegsQuery.error}
                title="Failed to load regularizations"
                onRetry={() => pendingRegsQuery.refetch()}
              />
            </div>
          ) : (pendingRegsQuery.data?.content || []).length === 0 ? (
            <EmptyState message="No pending attendance regularizations." />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {pendingRegsQuery.data!.content.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm"
                >
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">
                      {r.employeeName}{' '}
                      <span className="font-mono text-xs text-slate-400">({r.employeeCode})</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <Clock className="h-3 w-3" />
                      {formatDate(r.workDate)} • {r.requestedWorkMode} ({r.requestedHours}h)
                    </div>
                  </div>
                  <Badge value={r.status} />
                </div>
              ))}
            </div>
          )}

          {/* Latest HR Announcements */}
          <div className="border-t border-slate-200 px-5 py-3 dark:border-slate-800">
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                <Megaphone className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" />
                HR Notices
              </span>
              <Link
                to="/hr-desk"
                className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
              >
                Open HR Desk
              </Link>
            </div>
            {announcementsQuery.isLoading ? (
              <div className="text-xs text-slate-400">Loading announcements...</div>
            ) : (announcementsQuery.data || []).length === 0 ? (
              <div className="text-xs text-slate-400">No announcements posted.</div>
            ) : (
              <ul className="space-y-1.5">
                {announcementsQuery.data!.slice(0, 3).map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                      {a.title}
                    </span>
                    <Badge value={a.category} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      {/* Recent Audit Logs */}
      <section className="surface-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Recent Security &amp; Admin Audit Events
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Latest 6 immutable audit log entries
            </p>
          </div>
          <Link
            to="/admin/audit-logs"
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
          >
            Full audit log <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        {recentAuditQuery.isLoading ? (
          <SkeletonTable rows={4} columns={4} />
        ) : recentAuditQuery.isError ? (
          <div className="p-4">
            <ErrorAlert
              error={recentAuditQuery.error}
              title="Failed to load recent audit logs"
              onRetry={() => recentAuditQuery.refetch()}
            />
          </div>
        ) : (recentAuditQuery.data?.content || []).length === 0 ? (
          <EmptyState message="No audit events recorded yet." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="table-head">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Entity</th>
                </tr>
              </thead>
              <tbody className="table-divide">
                {recentAuditQuery.data!.content.map((log) => (
                  <tr key={log.id} className="table-row-hover">
                    <td className="whitespace-nowrap px-4 py-2.5 text-slate-600 dark:text-slate-400">
                      {formatDateTime(log.createdAt)}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                      {log.actorEmail}
                    </td>
                    <td className="px-4 py-2.5 font-mono font-semibold text-brand-700 dark:text-brand-400">
                      {log.action}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-slate-700 dark:text-slate-300">
                      {log.entityType}#{log.entityId}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
