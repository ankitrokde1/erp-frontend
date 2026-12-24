import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlarmClock,
  CalendarDays,
  Check,
  Clock,
  Coffee,
  History,
  List,
  LogIn,
  LogOut,
  Plus,
  UserCheck,
  UserMinus,
  Users,
  UserX,
  X,
} from 'lucide-react';
import {
  hrApi,
  type AttendanceMarkPayload,
  type AttendanceRegularizationPayload,
} from '../../api/hr.api';
import { adminApi } from '../../api/admin.api';
import { dashboardApi } from '../../api/dashboard.api';
import {
  ATTENDANCE_STATUSES,
  REGULARIZATION_STATUSES,
  WORK_MODES,
  formatEnumLabel,
} from '../../constants/enums';
import { useAuth } from '../../context/authContextValue';
import { useAllPages } from '../../hooks/useAllPages';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { ExportCsvButton } from '../../components/ui/ExportCsvButton';
import { FilterMenu } from '../../components/ui/FilterMenu';
import { FormField } from '../../components/ui/FormField';
import { KpiTile } from '../../components/ui/KpiTile';
import { Modal } from '../../components/ui/Modal';
import { type CalendarEventBadge, MonthCalendar } from '../../components/ui/MonthCalendar';
import { PageHeader } from '../../components/ui/PageHeader';
import { Pagination } from '../../components/ui/Pagination';
import { SkeletonBlock, SkeletonTable } from '../../components/ui/Skeleton';
import { TabBar } from '../../components/ui/TabBar';
import { useToast } from '../../context/toastContextValue';
import { Toolbar } from '../../components/ui/Toolbar';
import type {
  AttendanceRegularizationResponse,
  AttendanceResponse,
  AttendanceStatus,
  RegularizationStatus,
  UserResponse,
  WorkMode,
} from '../../types/erp';
import { getLocalTodayIso } from '../../utils/date';
import { formatDate, formatDateTime, parseApiError } from '../../utils/format';
import { fetchAllPages, paginateItems } from '../../utils/pagination';

function formatHoursHm(decimalHours: number): string {
  const totalMinutes = Math.max(0, Math.round(decimalHours * 60));
  const hrs = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return `${hrs}h ${mins}m`;
}

function formatElapsedSince(isoTimestamp: string | null, nowMs: number): string {
  if (!isoTimestamp) return '0h 0m';
  const startMs = new Date(isoTimestamp).getTime();
  if (Number.isNaN(startMs)) return '0h 0m';
  const totalMinutes = Math.max(0, Math.floor((nowMs - startMs) / 60000));
  const hrs = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return `${hrs}h ${mins}m`;
}

export function AttendancePage() {
  const { hasAnyPermission, hasPermission, activeRole } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const canViewTeam = hasAnyPermission(['HR_MANAGE', 'USER_READ']);
  const canManageHr = hasPermission('HR_MANAGE');
  const canApproveReg = hasAnyPermission(['HR_MANAGE', 'LEAVE_APPROVE']);
  const canReadUsers = hasPermission('USER_READ');

  const today = new Date();
  const todayIso = getLocalTodayIso();

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [tab, setTab] = useState<'my' | 'team' | 'my-reg' | 'team-reg'>(() => {
    const requested = searchParams.get('tab');
    if (requested === 'team' && canViewTeam) return 'team';
    if (requested === 'team-reg' && canApproveReg) return 'team-reg';
    if (requested === 'my-reg') return 'my-reg';
    return canViewTeam && activeRole === 'ROLE_HR' ? 'team' : 'my';
  });
  const [viewMode, setViewMode] = useState<'table' | 'calendar'>(() =>
    activeRole === 'ROLE_HR' && !canViewTeam ? 'calendar' : 'table',
  );
  const [calYear, setCalYear] = useState<number>(today.getFullYear());
  const [calMonth, setCalMonth] = useState<number>(today.getMonth());
  const [selectedCalDate, setSelectedCalDate] = useState<string>(todayIso);
  const [page, setPage] = useState(0);
  const [workMode, setWorkMode] = useState<WorkMode>('OFFICE');
  const [notes, setNotes] = useState('');
  const [teamDateFilter, setTeamDateFilter] = useState(todayIso);
  const [deptFilter, setDeptFilter] = useState('');
  const [regStatusFilter, setRegStatusFilter] = useState<RegularizationStatus | ''>('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 250);
  const [statusFilter, setStatusFilter] = useState('');
  const [modeFilter, setModeFilter] = useState('');

  const [markOpen, setMarkOpen] = useState(
    () => canManageHr && searchParams.get('action') === 'mark',
  );
  const [markFieldErrors, setMarkFieldErrors] = useState<Record<string, string>>({});

  const closeMarkModal = () => {
    setMarkOpen(false);
    if (searchParams.has('action')) setSearchParams({}, { replace: true });
  };
  const [markForm, setMarkForm] = useState<AttendanceMarkPayload>({
    userId: 0,
    workDate: todayIso,
    status: 'PRESENT',
    workMode: 'OFFICE',
    workHours: 8,
    notes: '',
  });

  const [regOpen, setRegOpen] = useState(false);
  const [regFieldErrors, setRegFieldErrors] = useState<Record<string, string>>({});
  const [regForm, setRegForm] = useState<AttendanceRegularizationPayload>({
    workDate: todayIso,
    requestedStatus: 'PRESENT',
    requestedWorkMode: 'OFFICE',
    requestedHours: 8,
    reason: '',
  });

  const [reviewTarget, setReviewTarget] = useState<AttendanceRegularizationResponse | null>(null);
  const [reviewDecision, setReviewDecision] = useState<'APPROVED' | 'REJECTED'>('APPROVED');
  const [reviewRemark, setReviewRemark] = useState('');

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  // Dedicated query for today's check-in card so pagination never hides today's record
  const todayQuery = useQuery({
    queryKey: ['hr', 'attendance', 'today'],
    queryFn: () => hrApi.listMyAttendance({ page: 0, size: 5 }),
  });

  const summaryQuery = useQuery({
    queryKey: ['dashboard', 'summary'],
    queryFn: dashboardApi.getSummary,
    enabled: tab === 'team' && canViewTeam,
    staleTime: 60_000,
  });

  const deptsQuery = useQuery({
    queryKey: ['admin', 'departments'],
    queryFn: adminApi.listDepartments,
    enabled: tab === 'team' && canViewTeam,
    staleTime: 300_000,
  });

  const myQuery = useAllPages(
    ['hr', 'attendance', 'my', 'all'],
    (p, s) => hrApi.listMyAttendance({ page: p, size: s }),
    { enabled: tab === 'my', staleTime: 30_000 },
  );

  // Full team result for the selected date (or all dates) so KPI cards, table, and CSV export match completely
  const teamQuery = useAllPages(
    ['hr', 'attendance', 'team', 'full', teamDateFilter],
    (p, s) =>
      hrApi.listTeamAttendance({
        workDate: teamDateFilter || undefined,
        includeShiftMetrics: true,
        page: p,
        size: s,
      }),
    { enabled: tab === 'team' && canViewTeam, staleTime: 30_000 },
  );

  const myRegQuery = useQuery({
    queryKey: ['hr', 'attendance', 'reg', 'my', 'all'],
    queryFn: () => fetchAllPages((p, s) => hrApi.listMyRegularizations({ page: p, size: s })),
    enabled: tab === 'my-reg',
  });

  const teamRegQuery = useQuery({
    queryKey: ['hr', 'attendance', 'reg', 'team', regStatusFilter, page],
    queryFn: () =>
      hrApi.listAllRegularizations({
        status: regStatusFilter || undefined,
        page,
        size: 20,
      }),
    enabled: tab === 'team-reg' && canApproveReg,
  });

  const usersQuery = useAllPages(
    ['users', 'all-options'],
    (p, s) => adminApi.listUsers({ page: p, size: s }),
    { enabled: (markOpen && canReadUsers) || (tab === 'team' && canViewTeam), staleTime: 120_000 },
  );

  const checkInMutation = useMutation({
    mutationFn: () => hrApi.checkIn({ workMode, notes: notes.trim() || undefined }),
    onSuccess: () => {
      showToast('Checked in for today', 'success');
      setNotes('');
      qc.invalidateQueries({ queryKey: ['hr', 'attendance'] });
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const checkOutMutation = useMutation({
    mutationFn: () => hrApi.checkOut({ notes: notes.trim() || undefined }),
    onSuccess: () => {
      showToast('Checked out successfully', 'success');
      setNotes('');
      qc.invalidateQueries({ queryKey: ['hr', 'attendance'] });
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const markMutation = useMutation({
    mutationFn: hrApi.markAttendance,
    onSuccess: () => {
      showToast('Attendance updated', 'success');
      qc.invalidateQueries({ queryKey: ['hr', 'attendance'] });
      setMarkFieldErrors({});
      closeMarkModal();
    },
    onError: (err) => {
      const parsed = parseApiError(err);
      if (parsed.fieldErrors) setMarkFieldErrors(parsed.fieldErrors);
      showToast(parsed.message, 'error');
    },
  });

  const regMutation = useMutation({
    mutationFn: hrApi.requestRegularization,
    onSuccess: () => {
      showToast('Regularization request submitted', 'success');
      qc.invalidateQueries({ queryKey: ['hr', 'attendance', 'reg'] });
      setRegFieldErrors({});
      setRegOpen(false);
    },
    onError: (err) => {
      const parsed = parseApiError(err);
      if (parsed.fieldErrors) setRegFieldErrors(parsed.fieldErrors);
      showToast(parsed.message, 'error');
    },
  });

  const reviewMutation = useMutation({
    mutationFn: ({
      id,
      decision,
      remark,
    }: {
      id: number;
      decision: 'APPROVED' | 'REJECTED';
      remark?: string;
    }) => hrApi.reviewRegularization(id, { status: decision, remark }),
    onSuccess: (_data, variables) => {
      showToast(`Regularization ${variables.decision.toLowerCase()}`, 'success');
      qc.invalidateQueries({ queryKey: ['hr', 'attendance'] });
      setReviewTarget(null);
      setReviewRemark('');
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const todayRecord = todayQuery.data?.content.find((a) => a.workDate === todayIso);
  const isAttendanceTab = tab === 'my' || tab === 'team';
  const isMyScope = tab === 'my' || tab === 'my-reg';

  const usersById = useMemo(() => {
    const map = new Map<number, UserResponse>();
    for (const u of usersQuery.data || []) {
      map.set(u.id, u);
    }
    return map;
  }, [usersQuery.data]);

  const filterAttendanceRows = useMemo(
    () => (items: AttendanceResponse[]) => {
      const q = debouncedSearch.trim().toLowerCase();
      return items.filter((row) => {
        if (statusFilter && row.status !== statusFilter) return false;
        if (modeFilter && row.workMode !== modeFilter) return false;
        if (tab === 'team' && deptFilter) {
          const emp = usersById.get(row.employeeId);
          if (!emp || emp.departmentCode !== deptFilter) return false;
        }
        if (q) {
          const emp = usersById.get(row.employeeId);
          const hay = `${row.employeeCode} ${row.employeeName} ${row.notes || ''} ${row.markedBy || ''} ${emp?.roles.join(' ') || ''} ${emp?.departmentCode || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
    },
    [debouncedSearch, statusFilter, modeFilter, tab, deptFilter, usersById],
  );

  const filterRegRows = (items: AttendanceRegularizationResponse[]) =>
    items.filter((r) => {
      if (tab === 'my-reg' && regStatusFilter && r.status !== regStatusFilter) return false;
      if (debouncedSearch.trim()) {
        const q = debouncedSearch.trim().toLowerCase();
        const hay = `${r.employeeCode} ${r.employeeName} ${r.reason}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

  const myFiltered = useMemo(
    () => filterAttendanceRows(myQuery.data || []),
    [filterAttendanceRows, myQuery.data],
  );
  const teamFiltered = useMemo(
    () => filterAttendanceRows(teamQuery.data || []),
    [filterAttendanceRows, teamQuery.data],
  );

  // KPI totals computed from full filtered result for the selected date
  const teamKpis = useMemo(() => {
    let present = 0;
    let absent = 0;
    let onLeave = 0;
    let halfDay = 0;
    let late = 0;
    for (const row of teamFiltered) {
      if (row.status === 'PRESENT') present += 1;
      else if (row.status === 'ABSENT') absent += 1;
      else if (row.status === 'ON_LEAVE') onLeave += 1;
      else if (row.status === 'HALF_DAY') halfDay += 1;
      if (row.lateArrival) late += 1;
    }
    const activeWorkforce =
      summaryQuery.data?.activeEmployees ??
      (usersQuery.data ? usersQuery.data.filter((u) => u.active).length : 0);
    return { activeWorkforce, present, absent, onLeave, halfDay, late };
  }, [teamFiltered, summaryQuery.data?.activeEmployees, usersQuery.data]);

  const myAttPaged = paginateItems(myFiltered, page, 20);
  const teamAttPaged = paginateItems(teamFiltered, page, 20);
  const myRegPaged = paginateItems(filterRegRows(myRegQuery.data || []), page, 20);
  const teamRegRows = filterRegRows(teamRegQuery.data?.content || []);

  const attendanceRows = tab === 'my' ? myAttPaged.content : teamAttPaged.content;
  const attendancePageMeta = tab === 'my' ? myAttPaged.page : teamAttPaged.page;
  const regRows = tab === 'my-reg' ? myRegPaged.content : teamRegRows;
  const regPageMeta = tab === 'my-reg' ? myRegPaged.page : teamRegQuery.data?.page;

  const teamCsvRows = useMemo(
    () =>
      teamFiltered.map((row) => {
        const emp = usersById.get(row.employeeId);
        return [
          row.workDate,
          row.employeeCode,
          row.employeeName,
          emp?.departmentCode || '',
          emp?.roles.map((r) => r.replace('ROLE_', '')).join(' / ') || '',
          emp?.employmentType ? formatEnumLabel(emp.employmentType) : '',
          formatEnumLabel(row.status),
          row.workMode,
          row.checkInAt || '',
          row.checkOutAt || '',
          formatHoursHm(row.workHours),
          row.lateArrival ? 'Yes' : 'No',
          row.overtimeHours ? formatHoursHm(row.overtimeHours) : '0h 0m',
          row.notes || '',
        ];
      }),
    [teamFiltered, usersById],
  );

  const myAttEventsByDate: Record<string, CalendarEventBadge[]> = {};
  if (tab === 'my') {
    for (const row of filterAttendanceRows(myQuery.data || [])) {
      const tone: CalendarEventBadge['tone'] =
        row.status === 'ABSENT'
          ? 'rose'
          : row.status === 'ON_LEAVE'
            ? 'amber'
            : row.status === 'HALF_DAY'
              ? 'accent'
              : row.workMode === 'WFH'
                ? 'brand'
                : 'emerald';
      myAttEventsByDate[row.workDate] = [
        {
          id: row.id,
          label: `${row.workMode === 'WFH' ? 'WFH' : formatEnumLabel(row.status)} (${formatHoursHm(row.workHours)})`,
          tone,
        },
      ];
    }
  }

  const selectedMyDayRecord =
    tab === 'my' ? (myQuery.data || []).find((a) => a.workDate === selectedCalDate) : undefined;

  const activeQuery =
    tab === 'my'
      ? myQuery
      : tab === 'team'
        ? teamQuery
        : tab === 'my-reg'
          ? myRegQuery
          : teamRegQuery;

  const dayOfMonth = new Date().getDate();
  const inWindow = dayOfMonth >= 20 && dayOfMonth <= 25;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Daily Attendance"
        subtitle="Check in/out daily, track elapsed hours & minutes, and manage attendance regularizations."
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setRegFieldErrors({});
                setRegForm({
                  workDate: getLocalTodayIso(),
                  requestedStatus: 'PRESENT',
                  requestedWorkMode: 'OFFICE',
                  requestedHours: 8,
                  reason: '',
                });
                setRegOpen(true);
              }}
            >
              <History className="h-4 w-4" />
              Regularize Attendance
            </Button>
            {canManageHr && (
              <Button
                onClick={() => {
                  setMarkFieldErrors({});
                  setMarkForm({
                    userId: usersQuery.data?.[0]?.id || 0,
                    workDate: getLocalTodayIso(),
                    status: 'PRESENT',
                    workMode: 'OFFICE',
                    workHours: 8,
                    notes: '',
                  });
                  setMarkOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Mark Employee Attendance
              </Button>
            )}
          </>
        }
      />

      {/* Mandatory Attendance Regularization Window Banner (20th - 25th) */}
      <div
        className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
          inWindow
            ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800/80 dark:bg-amber-950/50 dark:text-amber-200'
            : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300'
        }`}
      >
        {inWindow ? (
          <span>
            <strong>Mandatory Regularization Window Active (20th – 25th):</strong> Please submit and
            get approval for any missed attendance regularizations before cutoff. Auto-payroll runs
            on the 5th of every month.
          </span>
        ) : (
          <span>
            <strong>HR Notice:</strong> Attendance regularization is mandatory between the{' '}
            <strong>20th and 25th</strong> of every month. Payslips auto-generate on the{' '}
            <strong>5th</strong> of the following month based on verified attendance &amp; approved
            paid leaves.
          </span>
        )}
      </div>

      {/* Today's Check-In / Out Strip */}
      <div className="surface-card flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Today ({formatDate(todayIso)})
          </div>
          {todayQuery.isLoading ? (
            <SkeletonBlock className="mt-2 h-6 w-56" />
          ) : todayRecord ? (
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
              <Badge value={todayRecord.status} />
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {todayRecord.workMode}
              </span>
              <span>• In: {formatDateTime(todayRecord.checkInAt)}</span>
              {todayRecord.checkInAt && !todayRecord.checkOutAt && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <Clock className="h-3.5 w-3.5" />
                  Elapsed: {formatElapsedSince(todayRecord.checkInAt, nowMs)}
                </span>
              )}
              {todayRecord.checkOutAt && (
                <span>
                  • Out: {formatDateTime(todayRecord.checkOutAt)}{' '}
                  <strong className="text-slate-900 dark:text-slate-100">
                    ({formatHoursHm(todayRecord.workHours)})
                  </strong>
                </span>
              )}
              {todayRecord.notes && (
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  • Note: {todayRecord.notes}
                </span>
              )}
            </div>
          ) : (
            <div className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              You have not checked in yet today.
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!todayQuery.isLoading && !todayRecord && (
            <>
              <select
                aria-label="Work mode"
                value={workMode}
                onChange={(e) => setWorkMode(e.target.value as WorkMode)}
                className="input-field w-32"
              >
                {WORK_MODES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <input
                type="text"
                aria-label="Check-in note"
                placeholder="Optional note..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="input-field w-44"
              />
              <Button onClick={() => checkInMutation.mutate()} disabled={checkInMutation.isPending}>
                <LogIn className="h-4 w-4" />
                {checkInMutation.isPending ? 'Checking In...' : 'Check In'}
              </Button>
            </>
          )}
          {todayRecord && !todayRecord.checkOutAt && (
            <Button
              variant="secondary"
              onClick={() => checkOutMutation.mutate()}
              disabled={checkOutMutation.isPending}
            >
              <LogOut className="h-4 w-4" />
              {checkOutMutation.isPending ? 'Checking Out...' : 'Check Out'}
            </Button>
          )}
        </div>
      </div>

      {/* Tabs + Date Controls */}
      <TabBar
        tabs={[
          { key: 'my', label: 'My Attendance' },
          { key: 'team', label: 'Team Attendance', visible: canViewTeam },
          { key: 'my-reg', label: 'My Regularizations' },
          { key: 'team-reg', label: 'Regularization Approvals', visible: canApproveReg },
        ]}
        activeTab={tab}
        onChange={(nextTab) => {
          setTab(nextTab);
          setPage(0);
        }}
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            {isAttendanceTab && (
              <div
                role="group"
                aria-label="Attendance view mode"
                className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5 shadow-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <button
                  type="button"
                  onClick={() => setViewMode('calendar')}
                  aria-label="Month calendar view"
                  aria-pressed={viewMode === 'calendar'}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                    viewMode === 'calendar'
                      ? 'bg-brand-600 text-[var(--brand-on-primary)] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <CalendarDays className="h-3.5 w-3.5" />
                  Calendar
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  aria-label="Table view"
                  aria-pressed={viewMode === 'table'}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                    viewMode === 'table'
                      ? 'bg-brand-600 text-[var(--brand-on-primary)] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <List className="h-3.5 w-3.5" />
                  Table
                </button>
              </div>
            )}
            {tab === 'team' && canViewTeam && (
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter team attendance by department"
                  value={deptFilter}
                  onChange={(e) => {
                    setDeptFilter(e.target.value);
                    setPage(0);
                  }}
                  className="input-field w-44"
                >
                  <option value="">All Departments</option>
                  {(deptsQuery.data || [])
                    .filter((d) => d.active)
                    .map((d) => (
                      <option key={d.id} value={d.code}>
                        {d.code} — {d.name}
                      </option>
                    ))}
                </select>
                <input
                  type="date"
                  aria-label="Filter team attendance date"
                  value={teamDateFilter}
                  onChange={(e) => {
                    setTeamDateFilter(e.target.value);
                    setPage(0);
                  }}
                  className="input-field w-40"
                />
                {teamDateFilter ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setTeamDateFilter('');
                      setPage(0);
                    }}
                  >
                    All Dates
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setTeamDateFilter(getLocalTodayIso());
                      setPage(0);
                    }}
                  >
                    Today
                  </Button>
                )}
              </div>
            )}
          </div>
        }
      />

      {/* Team Attendance KPI Row (Complete result for selected date) */}
      {tab === 'team' && canViewTeam && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <KpiTile
            label="Total Workforce"
            value={teamKpis.activeWorkforce}
            sub="Active employees"
            icon={Users}
            tone="brand"
            loading={summaryQuery.isLoading && usersQuery.isLoading}
          />
          <KpiTile
            label="Present"
            value={teamKpis.present}
            sub={teamDateFilter ? formatDate(teamDateFilter) : 'All dates'}
            icon={UserCheck}
            tone="emerald"
            loading={teamQuery.isLoading}
          />
          <KpiTile
            label="Late Arrivals"
            value={teamKpis.late}
            sub="After shift threshold"
            icon={AlarmClock}
            tone="amber"
            loading={teamQuery.isLoading}
          />
          <KpiTile
            label="Absent"
            value={teamKpis.absent}
            sub="Marked absent"
            icon={UserX}
            tone="rose"
            loading={teamQuery.isLoading}
          />
          <KpiTile
            label="On Leave"
            value={teamKpis.onLeave}
            sub="Attendance ON_LEAVE"
            icon={UserMinus}
            tone="amber"
            loading={teamQuery.isLoading}
          />
          <KpiTile
            label="Half Day"
            value={teamKpis.halfDay}
            sub="Under 4 hrs / Half Day"
            icon={Coffee}
            tone="accent"
            loading={teamQuery.isLoading}
          />
        </div>
      )}

      {/* Search & FilterMenu & CSV Export */}
      <Toolbar
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          if (isMyScope || tab === 'team') setPage(0);
        }}
        searchPlaceholder="Search employee name, code, note..."
        searchPageOnlyNote={tab === 'team-reg'}
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            {tab === 'team' && canViewTeam && (
              <ExportCsvButton
                filename={`team-attendance-${teamDateFilter || 'all'}.csv`}
                headers={[
                  'Date',
                  'Employee Code',
                  'Employee Name',
                  'Department',
                  'Role',
                  'Employment Type',
                  'Status',
                  'Work Mode',
                  'Check In',
                  'Check Out',
                  'Worked Hours',
                  'Late Arrival',
                  'Overtime',
                  'Notes',
                ]}
                rows={teamCsvRows}
                disabled={teamQuery.isLoading}
              />
            )}
            {isAttendanceTab ? (
              <FilterMenu
                fields={[
                  {
                    key: 'status',
                    label: 'Status',
                    options: ATTENDANCE_STATUSES.map((s) => ({
                      value: s,
                      label: formatEnumLabel(s),
                    })),
                  },
                  {
                    key: 'workMode',
                    label: 'Work Mode',
                    options: WORK_MODES.map((m) => ({ value: m, label: m })),
                  },
                ]}
                values={{
                  ...(statusFilter ? { status: statusFilter } : {}),
                  ...(modeFilter ? { workMode: modeFilter } : {}),
                }}
                onApply={(next) => {
                  setStatusFilter(next.status || '');
                  setModeFilter(next.workMode || '');
                  if (tab === 'my' || tab === 'team') setPage(0);
                }}
              />
            ) : (
              <FilterMenu
                fields={[
                  {
                    key: 'status',
                    label: 'Status',
                    options: REGULARIZATION_STATUSES.map((s) => ({ value: s, label: s })),
                  },
                ]}
                values={{ ...(regStatusFilter ? { status: regStatusFilter } : {}) }}
                onApply={(next) => {
                  setRegStatusFilter((next.status as RegularizationStatus) || '');
                  setPage(0);
                }}
              />
            )}
          </div>
        }
      />

      {activeQuery.isError ? (
        <ErrorAlert
          error={activeQuery.error}
          title="Failed to load attendance data"
          onRetry={() => activeQuery.refetch()}
        />
      ) : isAttendanceTab && viewMode === 'calendar' && tab === 'my' ? (
        activeQuery.isLoading ? (
          <div className="surface-card p-6">
            <SkeletonBlock className="h-80 w-full" />
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="surface-card p-5 lg:col-span-8">
              <MonthCalendar
                year={calYear}
                month={calMonth}
                onMonthChange={(nextY, nextM) => {
                  setCalYear(nextY);
                  setCalMonth(nextM);
                }}
                eventsByDate={myAttEventsByDate}
                selectedDate={selectedCalDate}
                onSelectDate={setSelectedCalDate}
              />
            </div>
            <div className="surface-card space-y-4 p-5 lg:col-span-4">
              <div className="border-b border-slate-100 pb-3 dark:border-slate-800">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Selected Date
                </div>
                <div className="font-display text-base font-bold text-slate-900 dark:text-white">
                  {formatDate(selectedCalDate)}
                </div>
              </div>
              {selectedMyDayRecord ? (
                <div className="space-y-2.5 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge value={selectedMyDayRecord.status} />
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {selectedMyDayRecord.workMode}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-400">
                    <div>Check In: {formatDateTime(selectedMyDayRecord.checkInAt)}</div>
                    <div>Check Out: {formatDateTime(selectedMyDayRecord.checkOutAt)}</div>
                    <div className="mt-1 font-mono font-semibold text-slate-900 dark:text-white">
                      Duration: {formatHoursHm(selectedMyDayRecord.workHours)}
                    </div>
                  </div>
                  {selectedMyDayRecord.notes && (
                    <div className="rounded-xl bg-slate-50 p-2.5 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {selectedMyDayRecord.notes}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No attendance entry logged for {formatDate(selectedCalDate)}.
                </p>
              )}
              {selectedCalDate <= todayIso && (
                <Button
                  size="sm"
                  variant="secondary"
                  className="w-full"
                  onClick={() => {
                    setRegFieldErrors({});
                    setRegForm({
                      workDate: selectedCalDate,
                      requestedStatus: 'PRESENT',
                      requestedWorkMode: 'OFFICE',
                      requestedHours: 8,
                      reason: '',
                    });
                    setRegOpen(true);
                  }}
                >
                  <History className="h-3.5 w-3.5" />
                  Regularize {formatDate(selectedCalDate)}
                </Button>
              )}
            </div>
          </div>
        )
      ) : isAttendanceTab ? (
        <div className="space-y-4">
          {tab === 'team' && viewMode === 'calendar' && (
            <div className="surface-card p-4">
              <div className="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                Select a date to view team check-ins ({teamDateFilter ? formatDate(teamDateFilter) : 'All Dates'}):
              </div>
              <MonthCalendar
                compact
                year={calYear}
                month={calMonth}
                onMonthChange={(nextY, nextM) => {
                  setCalYear(nextY);
                  setCalMonth(nextM);
                }}
                eventsByDate={
                  teamDateFilter
                    ? {
                        [teamDateFilter]: [
                          { id: 'selected', label: 'Selected date', tone: 'brand' },
                        ],
                      }
                    : {}
                }
                selectedDate={teamDateFilter || undefined}
                onSelectDate={(iso) => {
                  setTeamDateFilter(iso);
                  setPage(0);
                }}
              />
            </div>
          )}
          <div className="surface-card overflow-hidden">
          {activeQuery.isLoading ? (
            <SkeletonTable rows={6} columns={tab === 'team' ? 9 : 6} />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="table-head">
                    <tr>
                      <th className="px-4 py-3">Date</th>
                      {tab === 'team' && <th className="px-4 py-3">Employee</th>}
                      {tab === 'team' && <th className="px-4 py-3">Role</th>}
                      {tab === 'team' && <th className="px-4 py-3">Employment Type</th>}
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Check In</th>
                      <th className="px-4 py-3">Check Out</th>
                      <th className="px-4 py-3">Worked Hours</th>
                      {tab === 'team' && <th className="px-4 py-3">Overtime</th>}
                      {tab !== 'team' && <th className="px-4 py-3">Mode</th>}
                    </tr>
                  </thead>
                  <tbody className="table-divide">
                    {attendanceRows.length === 0 ? (
                      <tr>
                        <td colSpan={tab === 'team' ? 9 : 6}>
                          <EmptyState message="No attendance records found." />
                        </td>
                      </tr>
                    ) : (
                      attendanceRows.map((row) => {
                        const isLiveToday =
                          row.workDate === todayIso && !!row.checkInAt && !row.checkOutAt;
                        const emp = usersById.get(row.employeeId);
                        const empInitials = row.employeeName
                          .split(' ')
                          .filter(Boolean)
                          .slice(0, 2)
                          .map((p) => p[0]?.toUpperCase() || '')
                          .join('');
                        return (
                          <tr key={row.id} className="table-row-hover">
                            <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                              {formatDate(row.workDate)}
                            </td>
                            {tab === 'team' && (
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-2.5">
                                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700 dark:bg-brand-900/60 dark:text-brand-200">
                                    {empInitials || 'EM'}
                                  </div>
                                  <div className="min-w-0">
                                    <Link
                                      to={`/hr/employees/${row.employeeId}`}
                                      className="font-semibold text-slate-900 hover:text-brand-700 hover:underline dark:text-white dark:hover:text-brand-300"
                                    >
                                      {row.employeeName}
                                    </Link>
                                    <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                                      {row.employeeCode}
                                      {emp?.departmentCode ? ` • ${emp.departmentCode}` : ''}
                                    </div>
                                  </div>
                                </div>
                              </td>
                            )}
                            {tab === 'team' && (
                              <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300">
                                <div className="font-medium">
                                  {emp?.designation ||
                                    emp?.roles.map((r) => r.replace('ROLE_', '')).join(', ') ||
                                    '—'}
                                </div>
                              </td>
                            )}
                            {tab === 'team' && (
                              <td className="px-4 py-3">
                                {emp?.employmentType ? (
                                  <Badge
                                    value={emp.employmentType}
                                    label={formatEnumLabel(emp.employmentType)}
                                  />
                                ) : (
                                  <span className="text-xs text-slate-400">—</span>
                                )}
                              </td>
                            )}
                            <td className="px-4 py-3">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Badge value={row.status} />
                                {row.lateArrival ? (
                                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                                    Late
                                  </span>
                                ) : null}
                                {tab === 'team' && (
                                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                                    {row.workMode}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                              {formatDateTime(row.checkInAt)}
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                              {formatDateTime(row.checkOutAt)}
                            </td>
                            <td
                              className="px-4 py-3 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100"
                              title={row.notes || undefined}
                            >
                              {isLiveToday ? (
                                <span className="text-emerald-700 dark:text-emerald-400">
                                  {formatElapsedSince(row.checkInAt, nowMs)} (live)
                                </span>
                              ) : (
                                formatHoursHm(row.workHours)
                              )}
                            </td>
                            {tab === 'team' && (
                              <td className="px-4 py-3 font-mono text-xs text-slate-700">
                                {row.overtimeHours && row.overtimeHours > 0
                                  ? formatHoursHm(row.overtimeHours)
                                  : '—'}
                              </td>
                            )}
                            {tab !== 'team' && (
                              <td className="px-4 py-3 text-xs font-semibold text-slate-700 dark:text-slate-300">
                                {row.workMode}
                              </td>
                            )}
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              <Pagination page={attendancePageMeta} onPageChange={setPage} />
            </>
          )}
          </div>
        </div>
      ) : (
        <div className="surface-card overflow-hidden">
          {activeQuery.isLoading ? (
            <SkeletonTable rows={6} columns={tab === 'team-reg' ? 6 : 4} />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="table-head">
                    <tr>
                      <th className="px-4 py-3">Date</th>
                      {tab === 'team-reg' && <th className="px-4 py-3">Employee</th>}
                      <th className="px-4 py-3">Requested</th>
                      <th className="px-4 py-3">Reason</th>
                      <th className="px-4 py-3">Status / Review</th>
                      {tab === 'team-reg' && <th className="px-4 py-3 text-right">Actions</th>}
                    </tr>
                  </thead>
                  <tbody className="table-divide">
                    {regRows.length === 0 ? (
                      <tr>
                        <td colSpan={tab === 'team-reg' ? 6 : 4}>
                          <EmptyState message="No regularization requests found." />
                        </td>
                      </tr>
                    ) : (
                      regRows.map((r) => (
                        <tr key={r.id} className="table-row-hover">
                          <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                            {formatDate(r.workDate)}
                          </td>
                          {tab === 'team-reg' && (
                            <td className="px-4 py-3">
                              <div className="font-semibold text-slate-900 dark:text-slate-100">
                                {r.employeeName}
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400">
                                {r.employeeCode}
                              </div>
                            </td>
                          )}
                          <td className="px-4 py-3 text-xs">
                            <Badge value={r.requestedStatus} />
                            <div className="mt-1 text-slate-600 dark:text-slate-400">
                              {r.requestedWorkMode} • {formatHoursHm(r.requestedHours)}
                            </div>
                          </td>
                          <td className="max-w-xs px-4 py-3 text-slate-700 dark:text-slate-300">
                            {r.reason}
                          </td>
                          <td className="px-4 py-3">
                            <Badge value={r.status} />
                            {r.reviewedByName && (
                              <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                By {r.reviewedByName}
                                {r.reviewerRemark ? `: ${r.reviewerRemark}` : ''}
                              </div>
                            )}
                          </td>
                          {tab === 'team-reg' && (
                            <td className="px-4 py-3 text-right">
                              {r.status === 'PENDING' && (
                                <div className="inline-flex gap-1">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    title="Approve"
                                    aria-label={`Approve regularization for ${r.employeeName}`}
                                    disabled={reviewMutation.isPending}
                                    className="text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/60"
                                    onClick={() => {
                                      setReviewTarget(r);
                                      setReviewDecision('APPROVED');
                                      setReviewRemark('');
                                    }}
                                  >
                                    <Check className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    title="Reject"
                                    aria-label={`Reject regularization for ${r.employeeName}`}
                                    disabled={reviewMutation.isPending}
                                    className="text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/60"
                                    onClick={() => {
                                      setReviewTarget(r);
                                      setReviewDecision('REJECTED');
                                      setReviewRemark('');
                                    }}
                                  >
                                    <X className="h-4 w-4" />
                                  </Button>
                                </div>
                              )}
                            </td>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <Pagination page={regPageMeta} onPageChange={setPage} />
            </>
          )}
        </div>
      )}

      {/* Mark Attendance Modal (HR) */}
      <Modal open={markOpen} onClose={closeMarkModal} title="Mark Employee Attendance">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!markForm.userId) {
              setMarkFieldErrors({ userId: 'Please select an employee' });
              showToast('Please select an employee', 'error');
              return;
            }
            setMarkFieldErrors({});
            markMutation.mutate(markForm);
          }}
          className="space-y-4"
        >
          <FormField label="Employee" required error={markFieldErrors.userId}>
            {canReadUsers ? (
              <select
                required
                value={markForm.userId || ''}
                onChange={(e) => setMarkForm({ ...markForm, userId: Number(e.target.value) })}
                className="input-field"
              >
                <option value="">Select employee...</option>
                {usersQuery.data
                  ?.filter((u) => u.active)
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.employeeCode} — {u.fullName}
                    </option>
                  ))}
              </select>
            ) : (
              <input
                type="number"
                required
                value={markForm.userId || ''}
                onChange={(e) => setMarkForm({ ...markForm, userId: Number(e.target.value) })}
                className="input-field"
              />
            )}
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Work Date" required error={markFieldErrors.workDate}>
              <input
                type="date"
                required
                value={markForm.workDate}
                onChange={(e) => setMarkForm({ ...markForm, workDate: e.target.value })}
                className="input-field"
              />
            </FormField>
            <FormField label="Status" required error={markFieldErrors.status}>
              <select
                value={markForm.status}
                onChange={(e) =>
                  setMarkForm({ ...markForm, status: e.target.value as AttendanceStatus })
                }
                className="input-field"
              >
                {ATTENDANCE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {formatEnumLabel(s)}
                  </option>
                ))}
              </select>
            </FormField>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Work Mode" error={markFieldErrors.workMode}>
              <select
                value={markForm.workMode || 'OFFICE'}
                onChange={(e) => setMarkForm({ ...markForm, workMode: e.target.value as WorkMode })}
                className="input-field"
              >
                {WORK_MODES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Hours" error={markFieldErrors.workHours}>
              <input
                type="number"
                min="0"
                max="24"
                step="0.25"
                value={markForm.workHours ?? 8}
                onChange={(e) => setMarkForm({ ...markForm, workHours: Number(e.target.value) })}
                className="input-field"
              />
            </FormField>
          </div>
          <FormField label="Mark Reason / Details" required error={markFieldErrors.notes}>
            <input
              required
              maxLength={300}
              value={markForm.notes || ''}
              onChange={(e) => setMarkForm({ ...markForm, notes: e.target.value })}
              placeholder="e.g. Manual mark by HR - forgot punch / field visit"
              className="input-field"
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={closeMarkModal}>
              Cancel
            </Button>
            <Button type="submit" disabled={markMutation.isPending}>
              {markMutation.isPending ? 'Saving...' : 'Save Attendance'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Request Regularization Modal */}
      <Modal
        open={regOpen}
        onClose={() => setRegOpen(false)}
        title="Request Attendance Regularization"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (regForm.workDate > todayIso) {
              setRegFieldErrors({ workDate: 'Cannot regularize a future date' });
              showToast('Cannot regularize a future date', 'error');
              return;
            }
            setRegFieldErrors({});
            regMutation.mutate({
              ...regForm,
              reason: regForm.reason.trim(),
            });
          }}
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Date" required error={regFieldErrors.workDate}>
              <input
                type="date"
                required
                max={todayIso}
                value={regForm.workDate}
                onChange={(e) => setRegForm({ ...regForm, workDate: e.target.value })}
                className="input-field"
              />
            </FormField>
            <FormField label="Status" required error={regFieldErrors.requestedStatus}>
              <select
                value={regForm.requestedStatus || 'PRESENT'}
                onChange={(e) =>
                  setRegForm({ ...regForm, requestedStatus: e.target.value as AttendanceStatus })
                }
                className="input-field"
              >
                <option value="PRESENT">PRESENT</option>
                <option value="HALF_DAY">HALF DAY</option>
              </select>
            </FormField>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Work Mode" error={regFieldErrors.requestedWorkMode}>
              <select
                value={regForm.requestedWorkMode || 'OFFICE'}
                onChange={(e) =>
                  setRegForm({ ...regForm, requestedWorkMode: e.target.value as WorkMode })
                }
                className="input-field"
              >
                {WORK_MODES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Hours Worked" required error={regFieldErrors.requestedHours}>
              <input
                type="number"
                required
                min="0.5"
                max="16"
                step="0.25"
                value={regForm.requestedHours}
                onChange={(e) => setRegForm({ ...regForm, requestedHours: Number(e.target.value) })}
                className="input-field"
              />
            </FormField>
          </div>
          <FormField label="Reason" required error={regFieldErrors.reason}>
            <textarea
              rows={3}
              required
              maxLength={500}
              value={regForm.reason}
              onChange={(e) => setRegForm({ ...regForm, reason: e.target.value })}
              placeholder="Explain missed check-in / check-out or WFH adjustment..."
              className="input-field"
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setRegOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={regMutation.isPending}>
              {regMutation.isPending ? 'Submitting...' : 'Submit Regularization'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Review Regularization Modal */}
      <Modal
        open={!!reviewTarget}
        onClose={() => setReviewTarget(null)}
        title={`${reviewDecision === 'APPROVED' ? 'Approve' : 'Reject'} Regularization`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!reviewTarget) return;
            reviewMutation.mutate({
              id: reviewTarget.id,
              decision: reviewDecision,
              remark: reviewRemark.trim() || undefined,
            });
          }}
          className="space-y-4"
        >
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
            <div className="text-slate-900 dark:text-slate-100">
              <strong>{reviewTarget?.employeeName}</strong> •{' '}
              {reviewTarget ? formatDate(reviewTarget.workDate) : ''}
            </div>
            <div className="mt-1 text-xs">
              Requested: {reviewTarget?.requestedStatus} ({reviewTarget?.requestedWorkMode},{' '}
              {reviewTarget ? formatHoursHm(reviewTarget.requestedHours) : ''})
            </div>
            <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              {reviewTarget?.reason}
            </div>
          </div>
          <FormField label="Reviewer Remark">
            <textarea
              rows={2}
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
              variant={reviewDecision === 'REJECTED' ? 'danger' : 'primary'}
              disabled={reviewMutation.isPending}
            >
              {reviewMutation.isPending ? 'Submitting...' : `Confirm ${reviewDecision}`}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
