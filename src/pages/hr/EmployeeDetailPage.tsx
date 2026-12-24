import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  IndianRupee,
  Mail,
  Pencil,
  Phone,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { adminApi } from '../../api/admin.api';
import { hrApi } from '../../api/hr.api';
import { leavesApi } from '../../api/leaves.api';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { FormField } from '../../components/ui/FormField';
import { Modal } from '../../components/ui/Modal';
import { type CalendarEventBadge, MonthCalendar } from '../../components/ui/MonthCalendar';
import { Pagination } from '../../components/ui/Pagination';
import { SkeletonBlock, SkeletonTable } from '../../components/ui/Skeleton';
import { SlipViewModal } from '../../components/ui/SlipViewModal';
import { TabBar } from '../../components/ui/TabBar';
import { useToast } from '../../context/toastContextValue';
import { UserFormModal } from '../../components/users/UserFormModal';
import { MONTH_NAMES, formatEnumLabel } from '../../constants/enums';
import { useAuth } from '../../context/authContextValue';
import { useAllPages } from '../../hooks/useAllPages';
import type { HrDocumentResponse, LeaveResponse, PayrollResponse } from '../../types/erp';
import { getLocalTodayIso } from '../../utils/date';
import { formatCurrency, formatDate, formatDateTime, parseApiError } from '../../utils/format';
import { paginateItems } from '../../utils/pagination';

function formatHoursHm(decimalHours: number): string {
  const totalMinutes = Math.max(0, Math.round(decimalHours * 60));
  return `${Math.floor(totalMinutes / 60)}h ${totalMinutes % 60}m`;
}

export default function EmployeeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const employeeId = Number(id);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { showToast } = useToast();
  const { hasPermission, hasAnyPermission, user: currentUser } = useAuth();

  const canManageUsers = hasPermission('USER_MANAGE');
  const canViewSalary = hasAnyPermission(['PAYROLL_READ', 'PAYROLL_MANAGE']);
  const canReadPayroll = canViewSalary;
  const canManagePayroll = hasPermission('PAYROLL_MANAGE');
  const canManageHr = hasPermission('HR_MANAGE');
  const canApproveLeave = hasPermission('LEAVE_APPROVE');

  const today = new Date();
  const [tab, setTab] = useState<'overview' | 'attendance' | 'leaves' | 'payslips' | 'documents'>(
    'overview',
  );
  const [editOpen, setEditOpen] = useState(false);
  const [deactivateOpen, setDeactivateOpen] = useState(false);

  const [calYear, setCalYear] = useState(today.getFullYear());
  const [calMonth, setCalMonth] = useState(today.getMonth());
  const [selectedDate, setSelectedDate] = useState(getLocalTodayIso());
  const [attPage, setAttPage] = useState(0);
  const [leavePage, setLeavePage] = useState(0);
  const [slipPage, setSlipPage] = useState(0);

  const [reviewTarget, setReviewTarget] = useState<{
    leave: LeaveResponse;
    decision: 'APPROVED' | 'REJECTED';
  } | null>(null);
  const [reviewRemark, setReviewRemark] = useState('');

  const [viewSlip, setViewSlip] = useState<PayrollResponse | null>(null);
  const [recalcTarget, setRecalcTarget] = useState<PayrollResponse | null>(null);
  const [payTarget, setPayTarget] = useState<PayrollResponse | null>(null);
  const [payRef, setPayRef] = useState('');

  const [verifyDocTarget, setVerifyDocTarget] = useState<HrDocumentResponse | null>(null);
  const [deleteDocTarget, setDeleteDocTarget] = useState<HrDocumentResponse | null>(null);

  const userQuery = useQuery({
    queryKey: ['admin', 'users', 'detail', employeeId],
    queryFn: () => adminApi.getUser(employeeId),
    enabled: Number.isFinite(employeeId) && employeeId > 0,
    placeholderData: keepPreviousData,
  });

  const allAttendanceQuery = useAllPages(
    ['hr', 'attendance', 'team', 'all-pages'],
    (p, s) => hrApi.listTeamAttendance({ page: p, size: s }),
    { enabled: tab === 'attendance', staleTime: 60_000 },
  );

  const empBalanceQuery = useQuery({
    queryKey: ['leaves', 'employee-balance', employeeId, today.getFullYear()],
    queryFn: () => leavesApi.getEmployeeBalance(employeeId, today.getFullYear()),
    enabled:
      Number.isFinite(employeeId) &&
      employeeId > 0 &&
      tab === 'leaves' &&
      (canApproveLeave || canManageHr || canManageUsers),
    staleTime: 60_000,
  });

  const allLeavesQuery = useAllPages(
    ['leaves', 'employee-all', employeeId],
    (p, s) => leavesApi.listAll({ userId: employeeId, page: p, size: s }),
    { enabled: tab === 'leaves' && canApproveLeave, staleTime: 60_000 },
  );

  const allPayrollsQuery = useAllPages(
    ['hr', 'payroll', 'all-pages'],
    (p, s) => hrApi.listAllPayrolls({ page: p, size: s }),
    { enabled: tab === 'payslips' && canReadPayroll, staleTime: 60_000 },
  );

  const allDocsQuery = useAllPages(
    ['hr', 'documents', 'employee-all', employeeId],
    (p, s) => hrApi.listAllDocuments({ employeeId, page: p, size: s }),
    { enabled: tab === 'documents' && canManageHr, staleTime: 60_000 },
  );

  const deleteUserMutation = useMutation({
    mutationFn: adminApi.deleteUser,
    onSuccess: () => {
      showToast('Employee deactivated and deleted', 'success');
      qc.invalidateQueries({ queryKey: ['admin', 'users'] });
      qc.invalidateQueries({ queryKey: ['users'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      navigate('/admin/users', { replace: true });
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const reviewLeaveMutation = useMutation({
    mutationFn: ({
      leaveId,
      decision,
      remark,
    }: {
      leaveId: number;
      decision: 'APPROVED' | 'REJECTED';
      remark?: string;
    }) => leavesApi.review(leaveId, { status: decision, remark }),
    onSuccess: (_data, vars) => {
      showToast(`Leave ${vars.decision.toLowerCase()}`, 'success');
      qc.invalidateQueries({ queryKey: ['leaves'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      setReviewTarget(null);
      setReviewRemark('');
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const recalculateMutation = useMutation({
    mutationFn: hrApi.recalculatePayroll,
    onSuccess: (updated) => {
      showToast('Payslip recalculated', 'success');
      qc.invalidateQueries({ queryKey: ['hr', 'payroll'] });
      setRecalcTarget(null);
      if (viewSlip?.id === updated.id) setViewSlip(updated);
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const markPaidMutation = useMutation({
    mutationFn: ({ slipId, ref }: { slipId: number; ref?: string }) =>
      hrApi.markPayrollPaid(slipId, ref),
    onSuccess: (updated) => {
      showToast('Payslip marked PAID', 'success');
      qc.invalidateQueries({ queryKey: ['hr', 'payroll'] });
      setPayTarget(null);
      setPayRef('');
      if (viewSlip?.id === updated.id) setViewSlip(updated);
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const verifyDocMutation = useMutation({
    mutationFn: hrApi.verifyDocument,
    onSuccess: () => {
      showToast('Document verified', 'success');
      qc.invalidateQueries({ queryKey: ['hr', 'documents'] });
      setVerifyDocTarget(null);
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const deleteDocMutation = useMutation({
    mutationFn: hrApi.deleteDocument,
    onSuccess: () => {
      showToast('Document removed', 'success');
      qc.invalidateQueries({ queryKey: ['hr', 'documents'] });
      setDeleteDocTarget(null);
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const empAttendance = useMemo(
    () => (allAttendanceQuery.data || []).filter((a) => a.employeeId === employeeId),
    [allAttendanceQuery.data, employeeId],
  );
  const empAttEvents = useMemo(() => {
    const map: Record<string, CalendarEventBadge[]> = {};
    for (const a of empAttendance) {
      map[a.workDate] = [
        {
          id: a.id,
          label: `${a.workMode === 'WFH' ? 'WFH' : formatEnumLabel(a.status)} (${formatHoursHm(a.workHours)})`,
          tone:
            a.status === 'ABSENT'
              ? 'rose'
              : a.status === 'ON_LEAVE'
                ? 'amber'
                : a.status === 'HALF_DAY'
                  ? 'accent'
                  : a.workMode === 'WFH'
                    ? 'brand'
                    : 'emerald',
        },
      ];
    }
    return map;
  }, [empAttendance]);
  const empAttPaged = paginateItems(empAttendance, attPage, 15);

  const empLeaves = useMemo(
    () => (allLeavesQuery.data || []).filter((lr) => lr.employeeId === employeeId),
    [allLeavesQuery.data, employeeId],
  );
  const empLeavesPaged = paginateItems(empLeaves, leavePage, 15);

  const empSlips = useMemo(
    () => (allPayrollsQuery.data || []).filter((s) => s.employeeId === employeeId),
    [allPayrollsQuery.data, employeeId],
  );
  const empSlipsPaged = paginateItems(empSlips, slipPage, 12);

  const empDocs = useMemo(
    () => (allDocsQuery.data || []).filter((d) => d.employeeId === employeeId),
    [allDocsQuery.data, employeeId],
  );

  if (!Number.isFinite(employeeId) || employeeId <= 0) {
    return (
      <div className="surface-card p-8 text-center">
        <p className="text-sm text-rose-600">Invalid employee ID.</p>
        <Link
          to="/admin/users"
          className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Employees
        </Link>
      </div>
    );
  }

  if (userQuery.isLoading) {
    return (
      <div className="space-y-5">
        <SkeletonBlock className="h-36 w-full" />
        <SkeletonTable rows={5} columns={5} />
      </div>
    );
  }

  if (userQuery.isError || !userQuery.data) {
    return (
      <div className="space-y-4">
        <Link
          to="/admin/users"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Employees
        </Link>
        <ErrorAlert
          error={userQuery.error}
          title="Unable to load employee profile"
          onRetry={() => userQuery.refetch()}
        />
      </div>
    );
  }

  const emp = userQuery.data;
  const initials = emp.fullName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className="space-y-5">
      <div>
        <Link
          to="/admin/users"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {canManageUsers ? 'All Employees' : 'Team Directory'}
        </Link>
      </div>

      {/* 1. Header Card */}
      <section className="surface-card-tinted p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-600 font-display text-lg font-bold text-[var(--brand-on-primary)] shadow-sm">
              {initials || 'EM'}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white sm:text-2xl">
                  {emp.fullName}
                </h1>
                <span className="rounded-lg bg-white/90 px-2 py-0.5 font-mono text-xs font-bold text-brand-700 shadow-sm dark:bg-slate-800 dark:text-brand-300">
                  {emp.employeeCode}
                </span>
                <Badge value={emp.active ? 'ACTIVE' : 'INACTIVE'} />
                {emp.locked && <Badge value="LOCKED" />}
              </div>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                {emp.designation || 'Team Member'}
                {emp.departmentName ? ` • ${emp.departmentName} (${emp.departmentCode})` : ''}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {emp.roles.map((r) => (
                  <span
                    key={r}
                    className="rounded-full bg-accent-100 px-2.5 py-0.5 text-[11px] font-semibold text-accent-700 dark:bg-accent-950/60 dark:text-accent-300"
                  >
                    {r.replace('ROLE_', '')}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {canManageUsers && (
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
                <Pencil className="h-3.5 w-3.5" />
                Edit
              </Button>
              <Button
                variant="danger"
                size="sm"
                disabled={deleteUserMutation.isPending}
                onClick={() => setDeactivateOpen(true)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Deactivate
              </Button>
            </div>
          )}
        </div>
      </section>

      {/* Section Tabs */}
      <TabBar
        tabs={[
          { key: 'overview', label: 'Personal & Job Info' },
          { key: 'attendance', label: 'Attendance' },
          { key: 'leaves', label: 'Leaves', visible: canApproveLeave },
          { key: 'payslips', label: 'Payslips', visible: canReadPayroll },
          { key: 'documents', label: 'Documents', visible: canManageHr },
        ]}
        activeTab={tab}
        onChange={setTab}
      />

      {/* 2. Personal & Job Info */}
      {tab === 'overview' && (
        <section className="surface-card grid gap-6 p-6 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Email
            </div>
            <div className="mt-1 flex items-center gap-2 text-sm font-medium text-slate-900 dark:text-white">
              <Mail className="h-4 w-4 text-brand-600 dark:text-brand-400" />
              {emp.email}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Phone
            </div>
            <div className="mt-1 flex items-center gap-2 text-sm font-medium text-slate-900 dark:text-white">
              <Phone className="h-4 w-4 text-brand-600 dark:text-brand-400" />
              {emp.phone || '—'}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Department
            </div>
            <div className="mt-1 flex items-center gap-2 text-sm font-medium text-slate-900 dark:text-white">
              <Building2 className="h-4 w-4 text-brand-600 dark:text-brand-400" />
              {emp.departmentName
                ? `${emp.departmentName} (${emp.departmentCode})`
                : emp.departmentCode || 'Unassigned'}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Employment Type
            </div>
            <div className="mt-1.5">
              <Badge
                value={emp.employmentType || 'FULL_TIME'}
                label={(emp.employmentType || 'FULL_TIME').replace('_', ' ')}
              />
            </div>
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Joining Date / Exit Date
            </div>
            <div className="mt-1 flex items-center gap-2 text-sm font-medium text-slate-900 dark:text-white">
              <CalendarDays className="h-4 w-4 text-brand-600 dark:text-brand-400" />
              <span>
                {formatDate(emp.joiningDate)}
                {emp.exitDate ? ` → Exit: ${formatDate(emp.exitDate)}` : ''}
              </span>
            </div>
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Reporting Manager
            </div>
            <div className="mt-1 flex items-center gap-2 text-sm font-medium text-slate-900 dark:text-white">
              <UserCheck className="h-4 w-4 text-brand-600 dark:text-brand-400" />
              {emp.reportingManagerId && emp.reportingManagerName ? (
                <Link
                  to={`/hr/employees/${emp.reportingManagerId}`}
                  className="text-brand-700 hover:underline dark:text-brand-300"
                >
                  {emp.reportingManagerName}
                </Link>
              ) : (
                'Unassigned'
              )}
            </div>
          </div>
          {canViewSalary && (
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Monthly Gross Salary
              </div>
              <div className="mt-1 flex items-center gap-1.5 font-display text-base font-bold text-emerald-700 dark:text-emerald-400">
                <IndianRupee className="h-4 w-4" />
                {emp.monthlySalary != null ? formatCurrency(emp.monthlySalary) : 'Not configured'}
              </div>
            </div>
          )}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Last Login
            </div>
            <div className="mt-1 text-sm text-slate-700 dark:text-slate-300">
              {formatDateTime(emp.lastLoginAt)}
            </div>
          </div>
        </section>
      )}

      {/* 3. Employee Attendance (Month Calendar + Table) */}
      {tab === 'attendance' && (
        <div className="space-y-5">
          {allAttendanceQuery.isError ? (
            <ErrorAlert
              error={allAttendanceQuery.error}
              title="Failed to load attendance"
              onRetry={() => allAttendanceQuery.refetch()}
            />
          ) : allAttendanceQuery.isLoading ? (
            <SkeletonTable rows={5} columns={5} />
          ) : (
            <>
              <div className="surface-card p-5">
                <MonthCalendar
                  year={calYear}
                  month={calMonth}
                  onMonthChange={(y, m) => {
                    setCalYear(y);
                    setCalMonth(m);
                  }}
                  eventsByDate={empAttEvents}
                  selectedDate={selectedDate}
                  onSelectDate={setSelectedDate}
                />
              </div>

              <div className="surface-card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="table-head">
                      <tr>
                        <th className="px-4 py-3">Date</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Mode</th>
                        <th className="px-4 py-3">Check In</th>
                        <th className="px-4 py-3">Check Out</th>
                        <th className="px-4 py-3">Worked Hours</th>
                      </tr>
                    </thead>
                    <tbody className="table-divide">
                      {empAttPaged.content.length === 0 ? (
                        <tr>
                          <td colSpan={6}>
                            <EmptyState message="No attendance logs recorded for this employee." />
                          </td>
                        </tr>
                      ) : (
                        empAttPaged.content.map((a) => (
                          <tr key={a.id} className="table-row-hover">
                            <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                              {formatDate(a.workDate)}
                            </td>
                            <td className="px-4 py-3">
                              <Badge value={a.status} />
                            </td>
                            <td className="px-4 py-3 text-xs font-semibold text-slate-700 dark:text-slate-300">
                              {a.workMode}
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                              {formatDateTime(a.checkInAt)}
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                              {formatDateTime(a.checkOutAt)}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900 dark:text-white">
                              {formatHoursHm(a.workHours)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
                <Pagination page={empAttPaged.page} onPageChange={setAttPage} />
              </div>
            </>
          )}
        </div>
      )}

      {/* 4. Employee Leaves */}
      {tab === 'leaves' && canApproveLeave && (
        <div className="space-y-4">
          {empBalanceQuery.data ? (
            <div className="grid gap-3 sm:grid-cols-4">
              <div className="surface-card px-4 py-3">
                <div className="text-[11px] font-semibold uppercase text-slate-500">
                  Available ({empBalanceQuery.data.year})
                </div>
                <div className="mt-1 font-display text-xl font-bold text-emerald-700">
                  {empBalanceQuery.data.availableDays}d
                </div>
              </div>
              <div className="surface-card px-4 py-3">
                <div className="text-[11px] font-semibold uppercase text-slate-500">Accrued / Quota</div>
                <div className="mt-1 font-display text-xl font-bold text-slate-900">
                  {empBalanceQuery.data.accruedDays}d / {empBalanceQuery.data.annualQuota}d
                </div>
              </div>
              <div className="surface-card px-4 py-3">
                <div className="text-[11px] font-semibold uppercase text-slate-500">Used</div>
                <div className="mt-1 font-display text-xl font-bold text-slate-900">
                  {empBalanceQuery.data.usedDays}d
                </div>
              </div>
              <div className="surface-card px-4 py-3">
                <div className="text-[11px] font-semibold uppercase text-slate-500">Pending / Unpaid</div>
                <div className="mt-1 font-display text-xl font-bold text-amber-700">
                  {empBalanceQuery.data.pendingDays}d / {empBalanceQuery.data.unpaidDays}d
                </div>
              </div>
            </div>
          ) : null}

          {allLeavesQuery.isError ? (
            <ErrorAlert
              error={allLeavesQuery.error}
              title="Failed to load leave requests"
              onRetry={() => allLeavesQuery.refetch()}
            />
          ) : allLeavesQuery.isLoading ? (
            <SkeletonTable rows={5} columns={6} />
          ) : (
            <div className="surface-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="table-head">
                    <tr>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Dates</th>
                      <th className="px-4 py-3">Days</th>
                      <th className="px-4 py-3">Reason</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="table-divide">
                    {empLeavesPaged.content.length === 0 ? (
                      <tr>
                        <td colSpan={6}>
                          <EmptyState message="No leave requests submitted by this employee." />
                        </td>
                      </tr>
                    ) : (
                      empLeavesPaged.content.map((lr) => {
                        const canReview =
                          lr.status === 'PENDING' && lr.employeeId !== currentUser?.id;
                        return (
                          <tr key={lr.id} className="table-row-hover">
                            <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                              {lr.leaveType}
                            </td>
                            <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                              {formatDate(lr.startDate)} → {formatDate(lr.endDate)}
                            </td>
                            <td className="px-4 py-3 font-mono font-semibold text-slate-900 dark:text-white">
                              {lr.totalDays}d
                            </td>
                            <td className="max-w-xs truncate px-4 py-3 text-slate-700 dark:text-slate-300">
                              {lr.reason}
                            </td>
                            <td className="px-4 py-3">
                              <Badge value={lr.status} />
                            </td>
                            <td className="px-4 py-3 text-right">
                              {canReview && (
                                <div className="inline-flex gap-1">
                                  <Button
                                    size="sm"
                                    disabled={reviewLeaveMutation.isPending}
                                    onClick={() => {
                                      setReviewRemark('');
                                      setReviewTarget({ leave: lr, decision: 'APPROVED' });
                                    }}
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                    Approve
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="danger"
                                    disabled={reviewLeaveMutation.isPending}
                                    onClick={() => {
                                      setReviewRemark('');
                                      setReviewTarget({ leave: lr, decision: 'REJECTED' });
                                    }}
                                  >
                                    <X className="h-3.5 w-3.5" />
                                    Reject
                                  </Button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              <Pagination page={empLeavesPaged.page} onPageChange={setLeavePage} />
            </div>
          )}
        </div>
      )}

      {/* 5. Employee Payslips */}
      {tab === 'payslips' && canReadPayroll && (
        <div>
          {allPayrollsQuery.isError ? (
            <ErrorAlert
              error={allPayrollsQuery.error}
              title="Failed to load payslips"
              onRetry={() => allPayrollsQuery.refetch()}
            />
          ) : allPayrollsQuery.isLoading ? (
            <SkeletonTable rows={5} columns={6} />
          ) : (
            <div className="surface-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="table-head">
                    <tr>
                      <th className="px-4 py-3">Slip #</th>
                      <th className="px-4 py-3">Period</th>
                      <th className="px-4 py-3">Gross</th>
                      <th className="px-4 py-3">Deductions</th>
                      <th className="px-4 py-3">Net Pay</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="table-divide">
                    {empSlipsPaged.content.length === 0 ? (
                      <tr>
                        <td colSpan={7}>
                          <EmptyState message="No payslips generated for this employee." />
                        </td>
                      </tr>
                    ) : (
                      empSlipsPaged.content.map((s) => {
                        const ded = s.pfDeduction + s.professionalTax + s.unpaidLeaveDeduction;
                        return (
                          <tr key={s.id} className="table-row-hover">
                            <td className="px-4 py-3 font-mono font-semibold text-brand-700 dark:text-brand-300">
                              {s.slipNumber}
                            </td>
                            <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                              {MONTH_NAMES[s.payMonth - 1]} {s.payYear}
                            </td>
                            <td className="px-4 py-3 font-mono text-slate-900 dark:text-white">
                              {formatCurrency(s.grossSalary, s.currency)}
                            </td>
                            <td className="px-4 py-3 font-mono text-rose-600 dark:text-rose-400">
                              -{formatCurrency(ded, s.currency)}
                            </td>
                            <td className="px-4 py-3 font-mono font-bold text-emerald-700 dark:text-emerald-400">
                              {formatCurrency(s.netSalary, s.currency)}
                            </td>
                            <td className="px-4 py-3">
                              <Badge value={s.status} />
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex gap-1">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  title="View Pay Slip"
                                  aria-label={`View payslip ${s.slipNumber}`}
                                  onClick={() => setViewSlip(s)}
                                >
                                  <Eye className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  title="Download PDF"
                                  aria-label={`Download PDF ${s.slipNumber}`}
                                  onClick={() =>
                                    hrApi
                                      .downloadPayslipPdf(s.id, s.slipNumber)
                                      .catch((err) => showToast(parseApiError(err).message, 'error'))
                                  }
                                >
                                  <Download className="h-4 w-4" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              <Pagination page={empSlipsPaged.page} onPageChange={setSlipPage} />
            </div>
          )}
        </div>
      )}

      {/* 6. Employee Documents */}
      {tab === 'documents' && canManageHr && (
        <div>
          {allDocsQuery.isError ? (
            <ErrorAlert
              error={allDocsQuery.error}
              title="Failed to load documents"
              onRetry={() => allDocsQuery.refetch()}
            />
          ) : allDocsQuery.isLoading ? (
            <SkeletonTable rows={5} columns={5} />
          ) : (
            <div className="surface-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="table-head">
                    <tr>
                      <th className="px-4 py-3">Title</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Reference / Link</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="table-divide">
                    {empDocs.length === 0 ? (
                      <tr>
                        <td colSpan={5}>
                          <EmptyState message="No HR documents uploaded for this employee." />
                        </td>
                      </tr>
                    ) : (
                      empDocs.map((d) => (
                        <tr key={d.id} className="table-row-hover">
                          <td className="px-4 py-3">
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {d.title}
                            </div>
                            {d.notes && (
                              <div className="text-xs text-slate-500 dark:text-slate-400">
                                {d.notes}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs font-semibold text-slate-700 dark:text-slate-300">
                            {formatEnumLabel(d.docType)}
                          </td>
                          <td className="px-4 py-3 text-xs">
                            {d.referenceCode && (
                              <div className="font-mono text-slate-700 dark:text-slate-300">
                                {d.referenceCode}
                              </div>
                            )}
                            {d.hasFile ? (
                              <button
                                type="button"
                                onClick={() =>
                                  void hrApi
                                    .downloadDocumentFile(d.id, d.fileName || d.title)
                                    .catch((err) => showToast(parseApiError(err).message, 'error'))
                                }
                                className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline"
                              >
                                <Download className="h-3.5 w-3.5" />
                                {d.fileName || 'Download File'}
                              </button>
                            ) : d.documentUrl ? (
                              <a
                                href={d.documentUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 font-medium text-brand-600 hover:underline dark:text-brand-400"
                              >
                                View Link <ExternalLink className="h-3 w-3" />
                              </a>
                            ) : null}
                          </td>
                          <td className="px-4 py-3">
                            {d.verified ? (
                              <div>
                                <Badge value="APPROVED" label="Verified" />
                                <div className="mt-0.5 text-[11px] text-slate-400">
                                  by {d.verifiedBy}
                                </div>
                              </div>
                            ) : (
                              <Badge value="PENDING" label="Unverified" />
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex gap-1">
                              {!d.verified && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  title="Verify Document"
                                  aria-label={`Verify ${d.title}`}
                                  disabled={
                                    verifyDocMutation.isPending || deleteDocMutation.isPending
                                  }
                                  className="text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/60"
                                  onClick={() => setVerifyDocTarget(d)}
                                >
                                  <CheckCircle2 className="h-4 w-4" />
                                </Button>
                              )}
                              <Button
                                variant="ghost"
                                size="sm"
                                title="Delete document"
                                aria-label={`Delete ${d.title}`}
                                disabled={
                                  verifyDocMutation.isPending || deleteDocMutation.isPending
                                }
                                className="text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/60"
                                onClick={() => setDeleteDocTarget(d)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Shared Modals & Confirmations */}
      {editOpen && (
        <UserFormModal
          key={`edit-${emp.id}-${emp.fullName}`}
          open={editOpen}
          editing={emp}
          onClose={() => setEditOpen(false)}
        />
      )}

      <ConfirmDialog
        open={deactivateOpen}
        onClose={() => setDeactivateOpen(false)}
        onConfirm={() => deleteUserMutation.mutate(emp.id)}
        title="Deactivate & Delete Employee"
        message={`Deactivate and delete ${emp.fullName} (${emp.employeeCode})? Active sessions will be revoked.`}
        confirmLabel="Deactivate & Delete"
        loading={deleteUserMutation.isPending}
      />

      <Modal
        open={!!reviewTarget}
        onClose={() => setReviewTarget(null)}
        title={`${reviewTarget?.decision === 'APPROVED' ? 'Approve' : 'Reject'} Leave Request`}
      >
        {reviewTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              reviewLeaveMutation.mutate({
                leaveId: reviewTarget.leave.id,
                decision: reviewTarget.decision,
                remark: reviewRemark.trim() || undefined,
              });
            }}
            className="space-y-4"
          >
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800/60">
              <div className="font-semibold text-slate-900 dark:text-white">
                {reviewTarget.leave.leaveType} ({reviewTarget.leave.totalDays}d)
              </div>
              <div className="text-xs text-slate-500">
                {formatDate(reviewTarget.leave.startDate)} → {formatDate(reviewTarget.leave.endDate)}
              </div>
            </div>
            <FormField label="Reviewer Remark (optional)">
              <textarea
                rows={3}
                maxLength={300}
                value={reviewRemark}
                onChange={(e) => setReviewRemark(e.target.value)}
                className="input-field"
              />
            </FormField>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setReviewTarget(null)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant={reviewTarget.decision === 'REJECTED' ? 'danger' : 'primary'}
                disabled={reviewLeaveMutation.isPending}
              >
                {reviewLeaveMutation.isPending ? 'Submitting...' : `Confirm ${reviewTarget.decision}`}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <SlipViewModal
        slip={viewSlip}
        onClose={() => setViewSlip(null)}
        canManage={canManagePayroll}
        mutating={recalculateMutation.isPending || markPaidMutation.isPending}
        onDownloadPdf={(s) =>
          hrApi
            .downloadPayslipPdf(s.id, s.slipNumber)
            .catch((err) => showToast(parseApiError(err).message, 'error'))
        }
        onRecalculate={(s) => setRecalcTarget(s)}
        onMarkPaid={(s) => {
          setPayRef('');
          setPayTarget(s);
        }}
      />

      <ConfirmDialog
        open={!!recalcTarget}
        onClose={() => setRecalcTarget(null)}
        onConfirm={() => recalcTarget && recalculateMutation.mutate(recalcTarget.id)}
        title="Recalculate Payslip"
        message={`Recalculate ${recalcTarget?.slipNumber || ''} from latest attendance & approved leaves?`}
        confirmLabel="Recalculate"
        variant="primary"
        loading={recalculateMutation.isPending}
      />

      <Modal
        open={!!payTarget}
        onClose={() => setPayTarget(null)}
        title={`Mark Salary Paid (${payTarget?.slipNumber || ''})`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!payTarget) return;
            markPaidMutation.mutate({ slipId: payTarget.id, ref: payRef.trim() || undefined });
          }}
          className="space-y-4"
        >
          <FormField label="Bank Transfer / UTR Reference">
            <input
              maxLength={100}
              value={payRef}
              onChange={(e) => setPayRef(e.target.value)}
              placeholder="NEFT-2026-..."
              className="input-field"
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setPayTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={markPaidMutation.isPending}>
              {markPaidMutation.isPending ? 'Updating...' : 'Confirm Paid'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!verifyDocTarget}
        onClose={() => setVerifyDocTarget(null)}
        onConfirm={() => verifyDocTarget && verifyDocMutation.mutate(verifyDocTarget.id)}
        title="Verify HR Document"
        message={`Verify document "${verifyDocTarget?.title || ''}"?`}
        confirmLabel="Verify Document"
        variant="primary"
        loading={verifyDocMutation.isPending}
      />

      <ConfirmDialog
        open={!!deleteDocTarget}
        onClose={() => setDeleteDocTarget(null)}
        onConfirm={() => deleteDocTarget && deleteDocMutation.mutate(deleteDocTarget.id)}
        title="Delete HR Document"
        message={`Remove document "${deleteDocTarget?.title || ''}"?`}
        confirmLabel="Remove Document"
        loading={deleteDocMutation.isPending}
      />

      {empDocs.length > 0 && (
        <span className="sr-only">
          <FileCheck2 className="h-3 w-3" />
        </span>
      )}
    </div>
  );
}
