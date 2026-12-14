import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Briefcase,
  CalendarDays,
  CheckSquare,
  Clock,
  FileText,
  FolderKanban,
  IndianRupee,
  Users,
} from 'lucide-react';
import { dashboardApi } from '../api/dashboard.api';
import { useAuth } from '../context/AuthContext';
import { Spinner } from '../components/ui/Spinner';
import { formatCurrency, parseApiError } from '../utils/format';

export function DashboardPage() {
  const { hasPermission, user } = useAuth();
  const canReadUsers = hasPermission('USER_READ');
  const canReadClients = hasPermission('CLIENT_READ');
  const canManageProjects = hasPermission('PROJECT_MANAGE');
  const canReadBilling = hasPermission('BILLING_READ');
  const canApproveLeave = hasPermission('LEAVE_APPROVE');

  const { data, isLoading, error } = useQuery({
    queryKey: ['dashboard', 'summary'],
    queryFn: dashboardApi.getSummary,
  });

  if (isLoading) return <Spinner label="Loading dashboard..." />;
  if (error || !data) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
        {parseApiError(error).message}
      </div>
    );
  }

  const personalKpis = [
    {
      label: 'My Assigned Projects',
      value: data.myAssignedProjects ?? 0,
      icon: FolderKanban,
      color: 'text-indigo-600 bg-indigo-50',
    },
    {
      label: 'My Open Tasks',
      value: data.myOpenTasks ?? 0,
      icon: CheckSquare,
      color: 'text-sky-600 bg-sky-50',
    },
    {
      label: 'My Blocked Tasks',
      value: data.myBlockedTasks ?? 0,
      icon: AlertTriangle,
      color: 'text-rose-600 bg-rose-50',
    },
    {
      label: 'My Logged Hours',
      value: `${data.myLoggedHours ?? 0}h`,
      icon: Clock,
      color: 'text-teal-600 bg-teal-50',
    },
    {
      label: 'Available Leave Balance',
      value: `${data.myAvailableLeaveDays ?? 0}d`,
      sub:
        (data.myPendingLeaveRequests ?? 0) > 0
          ? `${data.myPendingLeaveRequests} pending request(s)`
          : 'Paid leave pool',
      icon: CalendarDays,
      color: 'text-amber-600 bg-amber-50',
    },
  ];

  const orgKpis = [
    ...(canReadUsers && data.activeEmployees !== null
      ? [
          {
            label: 'Active Employees',
            value: data.activeEmployees,
            icon: Users,
            color: 'text-blue-600 bg-blue-50',
          },
        ]
      : []),
    ...(canReadClients && data.activeClients !== null
      ? [
          {
            label: 'Active Clients',
            value: data.activeClients,
            icon: Briefcase,
            color: 'text-emerald-600 bg-emerald-50',
          },
        ]
      : []),
    ...(canManageProjects && data.totalProjects !== null && data.activeProjects !== null
      ? [
          {
            label: 'Active / Total Projects',
            value: `${data.activeProjects} / ${data.totalProjects}`,
            icon: FolderKanban,
            color: 'text-indigo-600 bg-indigo-50',
          },
        ]
      : []),
    ...(canManageProjects && data.openTasks !== null
      ? [
          {
            label: 'Org Open Tasks',
            value: data.openTasks,
            icon: CheckSquare,
            color: 'text-sky-600 bg-sky-50',
          },
        ]
      : []),
    ...(canManageProjects && data.blockedTasks !== null
      ? [
          {
            label: 'Org Blocked Tasks',
            value: data.blockedTasks,
            icon: AlertTriangle,
            color: 'text-rose-600 bg-rose-50',
          },
        ]
      : []),
    ...(canApproveLeave && data.pendingLeaveRequests !== null
      ? [
          {
            label: 'Pending Team Leaves',
            value: data.pendingLeaveRequests,
            icon: CalendarDays,
            color: 'text-amber-600 bg-amber-50',
          },
        ]
      : []),
    ...(canReadBilling && data.totalInvoices !== null && data.overdueInvoices !== null
      ? [
          {
            label: 'Overdue / Total Invoices',
            value: `${data.overdueInvoices} / ${data.totalInvoices}`,
            icon: FileText,
            color: 'text-violet-600 bg-violet-50',
          },
        ]
      : []),
    ...(canManageProjects && data.totalLoggedHours !== null
      ? [
          {
            label:
              canReadBilling && data.billableLoggedHours !== null
                ? 'Billable / Total Hours'
                : 'Org Logged Hours',
            value:
              canReadBilling && data.billableLoggedHours !== null
                ? `${data.billableLoggedHours}h / ${data.totalLoggedHours}h`
                : `${data.totalLoggedHours}h`,
            icon: Clock,
            color: 'text-teal-600 bg-teal-50',
          },
        ]
      : []),
  ];

  const showBillingCards =
    canReadBilling &&
    data.totalBilledAmount !== null &&
    data.totalCollectedAmount !== null &&
    data.totalOutstandingAmount !== null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {canReadBilling ? 'Executive Dashboard' : 'My Workspace Dashboard'}
        </h1>
        <p className="text-sm text-slate-500">
          Welcome back, {user?.fullName}. Overview tailored to your workspace and role permissions.
        </p>
      </div>

      {/* Personal Workspace KPIs */}
      <div className="space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">My Workspace</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {personalKpis.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {item.label}
                  </span>
                  <div className={`rounded-xl p-2 ${item.color}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                </div>
                <div className="mt-3 text-2xl font-bold text-slate-900">{item.value}</div>
                {item.sub && <div className="mt-1 text-xs text-slate-500">{item.sub}</div>}
              </div>
            );
          })}
        </div>
      </div>

      {/* Role-Authorized Organization KPIs */}
      {orgKpis.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Organization Overview
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {orgKpis.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      {item.label}
                    </span>
                    <div className={`rounded-xl p-2 ${item.color}`}>
                      <Icon className="h-4 w-4" />
                    </div>
                  </div>
                  <div className="mt-3 text-2xl font-bold text-slate-900">{item.value}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Financial Summary (BILLING_READ only) */}
      {showBillingCards && (
        <div className="space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Financial Summary
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <IndianRupee className="h-4 w-4 text-brand-600" />
                Total Billed Amount
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900">
                {formatCurrency(data.totalBilledAmount!)}
              </div>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-6 shadow-sm">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-emerald-700">
                <IndianRupee className="h-4 w-4" />
                Total Collected
              </div>
              <div className="mt-2 text-2xl font-bold text-emerald-900">
                {formatCurrency(data.totalCollectedAmount!)}
              </div>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-6 shadow-sm">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-amber-700">
                <IndianRupee className="h-4 w-4" />
                Outstanding Receivable
              </div>
              <div className="mt-2 text-2xl font-bold text-amber-900">
                {formatCurrency(data.totalOutstandingAmount!)}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
