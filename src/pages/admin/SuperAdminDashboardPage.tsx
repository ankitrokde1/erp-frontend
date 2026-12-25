import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  FolderKanban,
  IndianRupee,
  Users,
} from 'lucide-react';
import { adminApi } from '../../api/admin.api';
import { dashboardApi } from '../../api/dashboard.api';
import { invoicesApi } from '../../api/invoices.api';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { StaggerGrid, StaggerItem } from '../../components/ui/Motion';
import { PageHeader } from '../../components/ui/PageHeader';
import { SkeletonKpiGrid, SkeletonTable } from '../../components/ui/Skeleton';
import { StatCard } from '../../components/ui/StatCard';
import { useAuth } from '../../context/authContextValue';
import { formatCurrency, formatDate, formatDateTime } from '../../utils/format';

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

  const overdueInvoicesQuery = useQuery({
    queryKey: ['invoices', 'dashboard-overdue'],
    queryFn: () => invoicesApi.list({ status: 'OVERDUE', page: 0, size: 5 }),
  });

  const recentAuditQuery = useQuery({
    queryKey: ['admin', 'audit-logs', 'dashboard-recent'],
    queryFn: () => adminApi.listAuditLogs({ page: 0, size: 6 }),
  });

  const summary = summaryQuery.data;

  return (
    <div className="space-y-8">
      {/* Tier 1: Executive Header */}
      <PageHeader
        title="Executive Command Dashboard"
        subtitle={`Welcome back, ${user?.fullName ?? 'Administrator'}. Key organization metrics, financial collections, and security audit overview.`}
        badge={
          <span className="rounded-full border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">
            Super Admin
          </span>
        }
      />

      {/* Tier 2: 6 Essential KPI Cards (2 x 3 Grid) */}
      {summaryQuery.isLoading ? (
        <div className="space-y-6">
          <SkeletonKpiGrid count={3} columns={3} />
          <SkeletonKpiGrid count={3} columns={3} />
        </div>
      ) : summaryQuery.isError || !summary ? (
        <ErrorAlert
          error={summaryQuery.error}
          title="Unable to load executive summary"
          onRetry={() => summaryQuery.refetch()}
        />
      ) : (
        <div className="space-y-6">
          <section aria-labelledby="admin-kpi-org">
            <h2
              id="admin-kpi-org"
              className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              Organization &amp; Projects
            </h2>
            <StaggerGrid className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
                  color="text-brand-600 bg-brand-50"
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
            </StaggerGrid>
          </section>

          <section aria-labelledby="admin-kpi-finance">
            <h2
              id="admin-kpi-finance"
              className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              Financial Overview
            </h2>
            <StaggerGrid className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
                  color="text-rose-600 bg-rose-50"
                  onClick={() => navigate('/invoices')}
                />
              </StaggerItem>
            </StaggerGrid>
          </section>
        </div>
      )}

      {/* Tier 3: Essential Admin Tables */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Overdue Invoices Watchlist */}
        <section className="surface-card flex flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900">Overdue Invoices</h2>
              <p className="text-xs text-slate-500">
                {overdueInvoicesQuery.data?.page?.totalElements ?? 0} overdue invoice(s)
              </p>
            </div>
            <Link
              to="/invoices"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline"
            >
              Open billing <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {overdueInvoicesQuery.isLoading ? (
            <SkeletonTable rows={4} columns={5} />
          ) : overdueInvoicesQuery.isError ? (
            <div className="p-5">
              <ErrorAlert
                error={overdueInvoicesQuery.error}
                title="Failed to load overdue invoices"
                onRetry={() => overdueInvoicesQuery.refetch()}
              />
            </div>
          ) : (overdueInvoicesQuery.data?.content || []).length === 0 ? (
            <EmptyState message="No overdue invoices." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="table-head">
                  <tr>
                    <th className="px-4 py-3">Invoice</th>
                    <th className="px-4 py-3">Client</th>
                    <th className="px-4 py-3">Due Date</th>
                    <th className="px-4 py-3 text-right">Balance Due</th>
                    <th className="px-4 py-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="table-divide">
                  {overdueInvoicesQuery.data!.content.map((inv) => (
                    <tr key={inv.id} className="table-row-hover">
                      <td className="whitespace-nowrap px-4 py-3 font-mono font-semibold text-brand-700">
                        {inv.invoiceNumber}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">{inv.clientName}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                        {formatDate(inv.dueDate)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-rose-700">
                        {formatCurrency(inv.balanceDue, inv.currency)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <Badge value={inv.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Recent Security & Admin Audit Events */}
        <section className="surface-card flex flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900">
                Recent Security &amp; Admin Audit Events
              </h2>
              <p className="text-xs text-slate-500">Latest 6 immutable audit log entries</p>
            </div>
            <Link
              to="/admin/audit-logs"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline"
            >
              Full audit log <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {recentAuditQuery.isLoading ? (
            <SkeletonTable rows={4} columns={4} />
          ) : recentAuditQuery.isError ? (
            <div className="p-5">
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
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                        {formatDateTime(log.createdAt)}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">{log.actorEmail}</td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono font-semibold text-brand-700">
                        {log.action}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-slate-700">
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
    </div>
  );
}
