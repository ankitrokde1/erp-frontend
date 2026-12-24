import { Suspense, lazy, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  CalendarPlus,
  Check,
  CheckCircle2,
  ClipboardCheck,
  IndianRupee,
  Megaphone,
  Pin,
  Sparkles,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { adminApi } from '../../api/admin.api';
import { dashboardApi } from '../../api/dashboard.api';
import { hrApi } from '../../api/hr.api';
import { leavesApi } from '../../api/leaves.api';
import { meetingsApi } from '../../api/meetings.api';
import { ApprovalList, type ApprovalItem } from '../../components/ui/ApprovalList';
import { AttendanceRing, type AttendanceRingSegment } from '../../components/ui/AttendanceRing';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { CycleStepper, type CycleStep } from '../../components/ui/CycleStepper';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { FormField } from '../../components/ui/FormField';
import { Modal } from '../../components/ui/Modal';
import { type CalendarEventBadge, MonthCalendar } from '../../components/ui/MonthCalendar';
import { SkeletonBlock } from '../../components/ui/Skeleton';
import { useToast } from '../../context/toastContextValue';
import { MONTH_NAMES, ONBOARDING_STATUSES, formatEnumLabel } from '../../constants/enums';
import { useAuth } from '../../context/authContextValue';
import { useTheme } from '../../context/themeContextValue';
import type {
  AttendanceRegularizationResponse,
  HrDocumentResponse,
  LeaveResponse,
  OnboardingStatus,
} from '../../types/erp';
import { getLocalTodayIso } from '../../utils/date';
import { formatDate, formatDateTime, parseApiError } from '../../utils/format';
import { fetchAllPages } from '../../utils/pagination';

const PlannedAbsencesTimeline = lazy(
  () => import('../../components/hr/PlannedAbsencesTimeline'),
);

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function HrDashboardPage() {
  const { user } = useAuth();
  const { roleTheme } = useTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const today = new Date();
  const todayIso = getLocalTodayIso();
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth() + 1;
  const prevMonthDate = new Date(currentYear, today.getMonth() - 1, 1);
  const prevCycleYear = prevMonthDate.getFullYear();
  const prevCycleMonth = prevMonthDate.getMonth() + 1;

  const [inboxTab, setInboxTab] = useState<'leaves' | 'regularizations' | 'documents'>('leaves');
  const [calYear, setCalYear] = useState(currentYear);
  const [calMonth, setCalMonth] = useState(today.getMonth());
  const [selectedHolidayDate, setSelectedHolidayDate] = useState<string>(todayIso);
  const [payrollScope, setPayrollScope] = useState<'current' | 'previous'>('current');

  // Confirmation dialogs for inline inbox actions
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

  const [verifyDocTarget, setVerifyDocTarget] = useState<HrDocumentResponse | null>(null);
  const [onboardingModalOpen, setOnboardingModalOpen] = useState(false);
  const [onboardingForm, setOnboardingForm] = useState({
    userId: 0,
    title: '',
    category: 'DOCUMENTATION',
    dueDate: todayIso,
    notes: '',
  });

  // Queries (all backed by real backend endpoints)
  const summaryQuery = useQuery({
    queryKey: ['dashboard', 'summary', 'compare-prev'],
    queryFn: () => dashboardApi.getSummaryWithComparison({ comparePreviousMonth: true }),
  });

  const onboardingQuery = useQuery({
    queryKey: ['hr', 'onboarding'],
    queryFn: () => hrApi.listOnboarding(),
    staleTime: 60_000,
  });

  const onboardingUsersQuery = useQuery({
    queryKey: ['users', 'hr-onboarding-options'],
    queryFn: () => fetchAllPages((p, s) => adminApi.listUsers({ page: p, size: s })),
    enabled: onboardingModalOpen,
    staleTime: 120_000,
  });

  const meetingsQuery = useQuery({
    queryKey: ['meetings', 'upcoming'],
    queryFn: () => meetingsApi.listUpcoming(),
    staleTime: 60_000,
  });

  const createOnboardingMutation = useMutation({
    mutationFn: () =>
      hrApi.createOnboarding({
        userId: onboardingForm.userId,
        title: onboardingForm.title.trim(),
        category: onboardingForm.category.trim() || undefined,
        dueDate: onboardingForm.dueDate || undefined,
        notes: onboardingForm.notes.trim() || undefined,
      }),
    onSuccess: () => {
      showToast('Onboarding task added.', 'success');
      setOnboardingModalOpen(false);
      setOnboardingForm({
        userId: 0,
        title: '',
        category: 'DOCUMENTATION',
        dueDate: todayIso,
        notes: '',
      });
      void qc.invalidateQueries({ queryKey: ['hr', 'onboarding'] });
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const updateOnboardingStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: OnboardingStatus }) =>
      hrApi.updateOnboardingStatus(id, status),
    onSuccess: () => {
      showToast('Onboarding status updated.', 'success');
      void qc.invalidateQueries({ queryKey: ['hr', 'onboarding'] });
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const deptsQuery = useQuery({
    queryKey: ['admin', 'departments'],
    queryFn: adminApi.listDepartments,
  });

  const todayAttendanceQuery = useQuery({
    queryKey: ['hr', 'attendance', 'team-all', todayIso],
    queryFn: () =>
      fetchAllPages((p, s) => hrApi.listTeamAttendance({ workDate: todayIso, page: p, size: s })),
  });

  const approvedLeavesQuery = useQuery({
    queryKey: ['leaves', 'approved-all', todayIso],
    queryFn: () =>
      fetchAllPages((p, s) => leavesApi.listAll({ status: 'APPROVED', page: p, size: s })),
  });

  const pendingLeavesQuery = useQuery({
    queryKey: ['leaves', 'team', 'hr-inbox-pending'],
    queryFn: () => leavesApi.listAll({ status: 'PENDING', page: 0, size: 12 }),
  });

  const pendingRegsQuery = useQuery({
    queryKey: ['hr', 'attendance', 'reg', 'hr-inbox-pending'],
    queryFn: () => hrApi.listAllRegularizations({ status: 'PENDING', page: 0, size: 12 }),
  });

  const docsInboxQuery = useQuery({
    queryKey: ['hr', 'documents', 'hr-inbox'],
    queryFn: () => hrApi.listAllDocuments({ page: 0, size: 100 }),
  });

  const holidaysQuery = useQuery({
    queryKey: ['hr', 'holidays', calYear],
    queryFn: () => hrApi.listHolidays(calYear),
  });

  const announcementsQuery = useQuery({
    queryKey: ['hr', 'announcements'],
    queryFn: hrApi.listAnnouncements,
  });

  const activeCycleYear = payrollScope === 'current' ? currentYear : prevCycleYear;
  const activeCycleMonth = payrollScope === 'current' ? currentMonth : prevCycleMonth;

  const cyclePayrollQuery = useQuery({
    queryKey: ['hr', 'payroll', 'cycle', activeCycleYear, activeCycleMonth],
    queryFn: () =>
      fetchAllPages((p, s) =>
        hrApi.listAllPayrolls({ year: activeCycleYear, month: activeCycleMonth, page: p, size: s }),
      ),
  });

  // Mutations with pending guard & toast feedback
  const leaveReviewMutation = useMutation({
    mutationFn: ({
      id,
      decision,
      remark,
    }: {
      id: number;
      decision: 'APPROVED' | 'REJECTED';
      remark?: string;
    }) => leavesApi.review(id, { status: decision, remark }),
    onSuccess: (_data, vars) => {
      showToast(`Leave request ${vars.decision.toLowerCase()}`, 'success');
      qc.invalidateQueries({ queryKey: ['leaves'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      setLeaveReviewTarget(null);
      setLeaveRemark('');
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const regReviewMutation = useMutation({
    mutationFn: ({
      id,
      decision,
      remark,
    }: {
      id: number;
      decision: 'APPROVED' | 'REJECTED';
      remark?: string;
    }) => hrApi.reviewRegularization(id, { status: decision, remark }),
    onSuccess: (_data, vars) => {
      showToast(`Regularization ${vars.decision.toLowerCase()}`, 'success');
      qc.invalidateQueries({ queryKey: ['hr', 'attendance'] });
      setRegReviewTarget(null);
      setRegRemark('');
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const verifyDocMutation = useMutation({
    mutationFn: (id: number) => hrApi.verifyDocument(id),
    onSuccess: () => {
      showToast('Document verified', 'success');
      qc.invalidateQueries({ queryKey: ['hr', 'documents'] });
      setVerifyDocTarget(null);
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  // Compute live Attendance Ring segments strictly from real API data
  const activeEmployees = summaryQuery.data?.activeEmployees ?? 0;
  const attendanceMap = new Map<number, { status: string; workMode: string }>();
  for (const row of todayAttendanceQuery.data || []) {
    attendanceMap.set(row.employeeId, { status: row.status, workMode: row.workMode });
  }

  let presentCount = 0;
  let wfhCount = 0;
  let onLeaveCount = 0;
  let absentCount = 0;

  attendanceMap.forEach((rec) => {
    if (rec.status === 'ABSENT') absentCount += 1;
    else if (rec.status === 'ON_LEAVE') onLeaveCount += 1;
    else if (rec.workMode === 'WFH') wfhCount += 1;
    else presentCount += 1;
  });

  const countedIds = new Set(attendanceMap.keys());
  for (const lr of approvedLeavesQuery.data || []) {
    if (
      lr.startDate <= todayIso &&
      lr.endDate >= todayIso &&
      !countedIds.has(lr.employeeId)
    ) {
      countedIds.add(lr.employeeId);
      onLeaveCount += 1;
    }
  }

  const accountedTotal = presentCount + wfhCount + onLeaveCount + absentCount;
  const notYetMarkedCount = Math.max(0, activeEmployees - accountedTotal);
  const workingTodayCount = presentCount + wfhCount;

  const attendanceSegments: AttendanceRingSegment[] = [
    { key: 'present', label: 'Present (Office/Hybrid)', value: presentCount, color: '#0f766e' },
    { key: 'wfh', label: 'WFH', value: wfhCount, color: '#0ea5e9' },
    { key: 'leave', label: 'On Leave', value: onLeaveCount, color: '#f59e0b' },
    { key: 'absent', label: 'Absent', value: absentCount, color: '#e11d48' },
    { key: 'unmarked', label: 'Not Yet Marked', value: notYetMarkedCount, color: '#94a3b8' },
  ];

  // Calendar events & upcoming holidays
  const holidayList = holidaysQuery.data || [];
  const holidayEventsByDate: Record<string, CalendarEventBadge[]> = {};
  for (const h of holidayList) {
    if (!holidayEventsByDate[h.holidayDate]) holidayEventsByDate[h.holidayDate] = [];
    holidayEventsByDate[h.holidayDate].push({
      id: h.id,
      label: h.name,
      tone: h.holidayType === 'PUBLIC' ? 'accent' : 'brand',
    });
  }
  const todayHoliday = holidayList.find((h) => h.holidayDate === todayIso);
  const upcomingHolidays = holidayList
    .filter((h) => h.holidayDate >= todayIso)
    .sort((a, b) => a.holidayDate.localeCompare(b.holidayDate))
    .slice(0, 4);

  const selectedDayHolidays = holidayList.filter((h) => h.holidayDate === selectedHolidayDate);
  const pinnedAnnouncements = (announcementsQuery.data || []).filter((a) => a.pinned).slice(0, 3);
  const activeDeptCount = (deptsQuery.data || []).filter((d) => d.active).length;

  // Reg window notice (20th to 25th)
  const dayOfMonth = today.getDate();
  const inRegWindow = dayOfMonth >= 20 && dayOfMonth <= 25;

  // Payroll cycle stepper
  const cycleSlips = cyclePayrollQuery.data || [];
  const totalCycleSlips = cycleSlips.length;
  const generatedCycleCount = cycleSlips.filter((s) => s.status === 'GENERATED').length;
  const paidCycleCount = cycleSlips.filter((s) => s.status === 'PAID').length;

  const payrollSteps: CycleStep[] =
    totalCycleSlips === 0
      ? [
          {
            key: 'generate',
            label: 'Generate Slips',
            detail: `No slips generated for ${MONTH_NAMES[activeCycleMonth - 1]} ${activeCycleYear} yet.`,
            state: 'active',
          },
          {
            key: 'review',
            label: 'Review & Recalculate',
            detail: 'Verify attendance, LOP deductions, and recalculate if needed.',
            state: 'pending',
          },
          {
            key: 'paid',
            label: 'Mark Paid',
            detail: 'Record bank/UTR settlement after salary disbursement.',
            state: 'pending',
          },
        ]
      : generatedCycleCount > 0
        ? [
            {
              key: 'generate',
              label: 'Generate Slips',
              detail: `${totalCycleSlips} payslip(s) generated.`,
              state: 'done',
            },
            {
              key: 'review',
              label: 'Review & Recalculate',
              detail: `${generatedCycleCount} slip(s) awaiting review & settlement.`,
              state: 'active',
            },
            {
              key: 'paid',
              label: 'Mark Paid',
              detail: `${paidCycleCount} of ${totalCycleSlips} marked paid.`,
              state: 'pending',
            },
          ]
        : [
            {
              key: 'generate',
              label: 'Generate Slips',
              detail: `${totalCycleSlips} payslip(s) generated.`,
              state: 'done',
            },
            {
              key: 'review',
              label: 'Review & Recalculate',
              detail: 'All generated slips finalized.',
              state: 'done',
            },
            {
              key: 'paid',
              label: 'Mark Paid',
              detail: `All ${paidCycleCount} slip(s) settled as PAID.`,
              state: 'done',
            },
          ];

  // Inbox rows mapping
  const pendingLeaves = pendingLeavesQuery.data?.content || [];
  const pendingRegs = pendingRegsQuery.data?.content || [];
  const docsTotalPages = docsInboxQuery.data?.page?.totalPages ?? 1;
  const unverifiedDocs = (docsInboxQuery.data?.content || []).filter((d) => !d.verified);

  const leaveInboxItems: ApprovalItem[] = pendingLeaves.map((lr) => ({
    id: `leave-${lr.id}`,
    title: `${lr.employeeName} (${lr.employeeCode})`,
    subtitle: `${formatDate(lr.startDate)} → ${formatDate(lr.endDate)} • ${lr.totalDays} day(s)`,
    description: lr.reason,
    meta: `Requested ${formatDateTime(lr.createdAt)}`,
    badge: { value: lr.leaveType },
    disabledNote:
      lr.employeeId === user?.id ? 'Self request (cannot approve own)' : undefined,
    actions: [
      {
        label: 'Approve',
        variant: 'primary',
        icon: Check,
        disabled: leaveReviewMutation.isPending,
        onClick: () => {
          setLeaveRemark('');
          setLeaveReviewTarget({ item: lr, decision: 'APPROVED' });
        },
      },
      {
        label: 'Reject',
        variant: 'danger',
        icon: X,
        disabled: leaveReviewMutation.isPending,
        onClick: () => {
          setLeaveRemark('');
          setLeaveReviewTarget({ item: lr, decision: 'REJECTED' });
        },
      },
    ],
  }));

  const regInboxItems: ApprovalItem[] = pendingRegs.map((r) => ({
    id: `reg-${r.id}`,
    title: `${r.employeeName} (${r.employeeCode})`,
    subtitle: `${formatDate(r.workDate)} • ${r.requestedWorkMode} • ${r.requestedHours}h`,
    description: r.reason,
    meta: `Submitted ${formatDateTime(r.createdAt)}`,
    badge: { value: r.requestedStatus },
    actions: [
      {
        label: 'Approve',
        variant: 'primary',
        icon: Check,
        disabled: regReviewMutation.isPending,
        onClick: () => {
          setRegRemark('');
          setRegReviewTarget({ item: r, decision: 'APPROVED' });
        },
      },
      {
        label: 'Reject',
        variant: 'danger',
        icon: X,
        disabled: regReviewMutation.isPending,
        onClick: () => {
          setRegRemark('');
          setRegReviewTarget({ item: r, decision: 'REJECTED' });
        },
      },
    ],
  }));

  const docInboxItems: ApprovalItem[] = unverifiedDocs.slice(0, 12).map((d) => ({
    id: `doc-${d.id}`,
    title: d.title,
    subtitle: `${d.employeeName} (${d.employeeCode}) • ${formatEnumLabel(d.docType)}`,
    description: d.notes || (d.referenceCode ? `Ref: ${d.referenceCode}` : undefined),
    meta: `Uploaded ${formatDateTime(d.createdAt)}`,
    badge: { value: 'PENDING', label: 'Unverified' },
    actions: [
      {
        label: 'Verify Document',
        variant: 'primary',
        icon: CheckCircle2,
        disabled: verifyDocMutation.isPending,
        onClick: () => setVerifyDocTarget(d),
      },
    ],
  }));

  const activeInboxConfig =
    inboxTab === 'leaves'
      ? {
          items: leaveInboxItems,
          loading: pendingLeavesQuery.isLoading,
          error: pendingLeavesQuery.error,
          onRetry: () => pendingLeavesQuery.refetch(),
          emptyMessage: 'No pending leave requests right now.',
          viewAllTo: '/leaves',
          viewAllLabel: 'Manage all leaves',
          note: undefined,
        }
      : inboxTab === 'regularizations'
        ? {
            items: regInboxItems,
            loading: pendingRegsQuery.isLoading,
            error: pendingRegsQuery.error,
            onRetry: () => pendingRegsQuery.refetch(),
            emptyMessage: 'No pending attendance regularizations.',
            viewAllTo: '/attendance',
            viewAllLabel: 'Open attendance logs',
            note: undefined,
          }
        : {
            items: docInboxItems,
            loading: docsInboxQuery.isLoading,
            error: docsInboxQuery.error,
            onRetry: () => docsInboxQuery.refetch(),
            emptyMessage: 'All uploaded onboarding & KYC documents are verified.',
            viewAllTo: '/hr-desk',
            viewAllLabel: 'Open HR Desk queue',
            note:
              docsTotalPages > 1
                ? `Backend returns documents paginated without a verified=false filter; showing unverified items from page 1 of ${docsTotalPages}.`
                : undefined,
          };

  const quickActions = [
    {
      label: 'Onboard Employee',
      to: '/admin/users?action=onboard',
      icon: UserPlus,
      primary: true,
    },
    {
      label: 'Mark Attendance',
      to: '/attendance?action=mark',
      icon: ClipboardCheck,
    },
    {
      label: 'Run Payroll',
      to: '/payroll?action=run',
      icon: IndianRupee,
    },
    {
      label: 'Add Holiday',
      to: '/holidays?action=add',
      icon: CalendarPlus,
    },
    {
      label: 'Publish Announcement',
      to: '/hr-desk?action=announce',
      icon: Megaphone,
    },
  ];

  const readableDate = today.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const ringLoading =
    summaryQuery.isLoading || todayAttendanceQuery.isLoading || approvedLeavesQuery.isLoading;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* 1. Top Hero Strip (Mobile: 1st, Desktop: 1st full-width) */}
      <section className="surface-card-tinted order-1 p-5 sm:p-6 lg:col-span-12">
        <div className="flex flex-col gap-6 xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0 flex-1 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-100 px-3 py-1 text-xs font-bold text-brand-700 dark:bg-brand-900/60 dark:text-brand-200">
                <Sparkles className="h-3.5 w-3.5" />
                {roleTheme.themeName}
              </span>
              <span className="rounded-full bg-white/80 px-3 py-1 text-xs font-medium text-slate-600 shadow-sm dark:bg-slate-900/70 dark:text-slate-300">
                {readableDate}
              </span>
              {todayHoliday && (
                <span className="rounded-full bg-accent-100 px-3 py-1 text-xs font-semibold text-accent-700 dark:bg-accent-900/60 dark:text-accent-200">
                  Holiday Today: {todayHoliday.name}
                </span>
              )}
            </div>

            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                {getTimeGreeting()}, {user?.fullName?.split(' ')[0] || 'HR'}
              </h1>
              <p className="mt-1 max-w-2xl text-sm text-slate-600 dark:text-slate-300">
                Track daily workforce presence, review pending leave and regularization requests,
                and keep this month&apos;s payroll cycle on schedule.
              </p>
            </div>

            {summaryQuery.isError ? (
              <ErrorAlert
                error={summaryQuery.error}
                title="Unable to load headcount summary"
                onRetry={() => summaryQuery.refetch()}
              />
            ) : (
              <div className="flex flex-wrap gap-3">
                <div className="flex items-center gap-3 rounded-2xl border border-brand-200/70 bg-white/90 px-4 py-2.5 shadow-sm dark:border-slate-700 dark:bg-slate-900/80">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-900/50 dark:text-brand-300">
                    <Users className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Active Headcount
                    </div>
                    <div className="font-display text-lg font-bold text-slate-900 dark:text-white">
                      {summaryQuery.isLoading ? '…' : activeEmployees}
                      {activeDeptCount > 0 && (
                        <span className="ml-1.5 text-xs font-normal text-slate-500 dark:text-slate-400">
                          across {activeDeptCount} depts
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 rounded-2xl border border-accent-200/70 bg-white/90 px-4 py-2.5 shadow-sm dark:border-slate-700 dark:bg-slate-900/80">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-50 text-accent-700 dark:bg-accent-900/50 dark:text-accent-300">
                    <ClipboardCheck className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Working Today
                    </div>
                    <div className="font-display text-lg font-bold text-slate-900 dark:text-white">
                      {ringLoading ? '…' : `${workingTodayCount} / ${activeEmployees}`}
                    </div>
                  </div>
                </div>

                <div
                  className={`flex items-center rounded-2xl border px-4 py-2.5 text-xs font-medium ${
                    inRegWindow
                      ? 'border-accent-300 bg-accent-50 text-accent-900 dark:border-accent-800 dark:bg-accent-950/60 dark:text-accent-200'
                      : 'border-slate-200 bg-white/80 text-slate-600 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-300'
                  }`}
                >
                  {inRegWindow
                    ? 'Regularization Window Open (20th–25th) — Clear pending requests before payroll cutoff.'
                    : 'Regularization Window: 20th–25th monthly • Auto-payroll runs on 5th.'}
                </div>
              </div>
            )}
          </div>

          <div className="shrink-0 rounded-2xl border border-brand-200/60 bg-white/90 p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
            <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Live Workforce Attendance Today
            </div>
            {todayAttendanceQuery.isError ? (
              <ErrorAlert
                error={todayAttendanceQuery.error}
                title="Failed to load attendance ring"
                onRetry={() => todayAttendanceQuery.refetch()}
              />
            ) : (
              <AttendanceRing
                segments={attendanceSegments}
                total={Math.max(activeEmployees, accountedTotal)}
                centerValue={ringLoading ? '…' : workingTodayCount}
                centerLabel="Checked In"
                loading={ringLoading}
              />
            )}
          </div>
        </div>
      </section>

      {/* 2. Quick Actions Bar (Mobile: 3rd after Inbox; Desktop: 2nd below Hero) */}
      <section aria-label="HR Quick Actions" className="order-3 lg:order-2 lg:col-span-12">
        <div className="surface-card flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Quick Actions
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {quickActions.map((action) => {
              const Icon = action.icon;
              return (
                <Button
                  key={action.label}
                  size="sm"
                  variant={action.primary ? 'primary' : 'secondary'}
                  onClick={() => navigate(action.to)}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {action.label}
                </Button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Main Column: Approvals Inbox + Onboarding Checklist (Mobile: 2nd; Desktop: 4th left 8 cols) */}
      <div className="order-2 space-y-5 lg:order-4 lg:col-span-8">
        <ApprovalList
          title="Approvals Inbox"
          subtitle="Review employee leave requests, attendance regularizations, and onboarding documents inline."
          activeTab={inboxTab}
          onTabChange={(k) => setInboxTab(k as 'leaves' | 'regularizations' | 'documents')}
          tabs={[
            {
              key: 'leaves',
              label: 'Leave Requests',
              count: pendingLeavesQuery.data?.page?.totalElements ?? 0,
            },
            {
              key: 'regularizations',
              label: 'Regularizations',
              count: pendingRegsQuery.data?.page?.totalElements ?? 0,
            },
            {
              key: 'documents',
              label: 'Unverified Docs',
              count:
                docsTotalPages > 1
                  ? `${unverifiedDocs.length}+`
                  : unverifiedDocs.length,
            },
          ]}
          items={activeInboxConfig.items}
          loading={activeInboxConfig.loading}
          error={activeInboxConfig.error}
          onRetry={activeInboxConfig.onRetry}
          emptyMessage={activeInboxConfig.emptyMessage}
          note={activeInboxConfig.note}
          viewAllTo={activeInboxConfig.viewAllTo}
          viewAllLabel={activeInboxConfig.viewAllLabel}
        />

        {/* Onboarding Checklist (GET / POST / PATCH /api/v1/hr/onboarding) */}
        <section className="surface-card p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                New-Joiner Onboarding Checklist ({onboardingQuery.data?.length ?? 0})
              </h2>
              <p className="text-xs text-slate-500">
                Track onboarding tasks and update completion status live
              </p>
            </div>
            <Button size="sm" variant="secondary" onClick={() => setOnboardingModalOpen(true)}>
              <UserPlus className="h-3.5 w-3.5" />
              Assign Task
            </Button>
          </div>

          {onboardingQuery.isLoading ? (
            <SkeletonBlock className="h-28 w-full" />
          ) : onboardingQuery.isError ? (
            <ErrorAlert
              error={onboardingQuery.error}
              title="Failed to load onboarding checklist"
              onRetry={() => void onboardingQuery.refetch()}
            />
          ) : (onboardingQuery.data ?? []).length === 0 ? (
            <EmptyState message="No onboarding tasks assigned yet." />
          ) : (
            <div className="divide-y divide-slate-100">
              {(onboardingQuery.data ?? []).slice(0, 8).map((task) => (
                <div
                  key={task.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link
                        to={`/hr/employees/${task.userId}`}
                        className="font-semibold text-brand-700 hover:underline"
                      >
                        {task.employeeName} ({task.employeeCode})
                      </Link>
                      {task.category ? (
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                          {task.category}
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-0.5 font-semibold text-slate-900">{task.title}</div>
                    {task.dueDate ? (
                      <div className="text-slate-500">Due {formatDate(task.dueDate)}</div>
                    ) : null}
                  </div>
                  <select
                    aria-label={`Onboarding status for ${task.title}`}
                    value={task.status}
                    disabled={updateOnboardingStatusMutation.isPending}
                    onChange={(e) =>
                      updateOnboardingStatusMutation.mutate({
                        id: task.id,
                        status: e.target.value as OnboardingStatus,
                      })
                    }
                    className="input-field h-8 w-36 py-1 text-xs font-medium"
                  >
                    {ONBOARDING_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {formatEnumLabel(s)}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* 5. Planned Absences Timeline (Mobile: 5th; Desktop: 3rd full-width above Inbox & Rail) */}
      <div className="order-5 lg:order-3 lg:col-span-12">
        <Suspense
          fallback={
            <div className="surface-card space-y-3 p-5">
              <SkeletonBlock className="h-7 w-48" />
              <SkeletonBlock className="h-56 w-full" />
            </div>
          }
        >
          <PlannedAbsencesTimeline />
        </Suspense>
      </div>

      {/* 4. Right Rail (Mobile: 4th; Desktop: 5th right 4 cols) */}
      <aside className="order-4 space-y-5 lg:order-5 lg:col-span-4">
        {/* Payroll Cycle Stepper */}
        <section className="surface-card p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Payroll Cycle
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {MONTH_NAMES[activeCycleMonth - 1]} {activeCycleYear} Status
              </p>
            </div>
            <div className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold dark:border-slate-700 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setPayrollScope('current')}
                className={`rounded-full px-2.5 py-1 transition ${
                  payrollScope === 'current'
                    ? 'bg-brand-600 text-[var(--brand-on-primary)] shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                {MONTH_NAMES[currentMonth - 1]}
              </button>
              <button
                type="button"
                onClick={() => setPayrollScope('previous')}
                className={`rounded-full px-2.5 py-1 transition ${
                  payrollScope === 'previous'
                    ? 'bg-brand-600 text-[var(--brand-on-primary)] shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                {MONTH_NAMES[prevCycleMonth - 1]}
              </button>
            </div>
          </div>

          {cyclePayrollQuery.isLoading ? (
            <div className="space-y-3">
              <SkeletonBlock className="h-10 w-full" />
              <SkeletonBlock className="h-10 w-full" />
              <SkeletonBlock className="h-10 w-full" />
            </div>
          ) : cyclePayrollQuery.isError ? (
            <ErrorAlert
              error={cyclePayrollQuery.error}
              title="Unable to check payroll status"
              onRetry={() => cyclePayrollQuery.refetch()}
            />
          ) : (
            <CycleStepper steps={payrollSteps} />
          )}

          <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
            <Link
              to="/payroll"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300"
            >
              Manage payroll &amp; payslips
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>

        {/* Mini Holiday Calendar + Upcoming Holidays */}
        <section className="surface-card p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Holiday Calendar
            </h2>
            <Link
              to="/holidays"
              className="text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300"
            >
              Full calendar
            </Link>
          </div>

          {holidaysQuery.isLoading ? (
            <SkeletonBlock className="h-56 w-full" />
          ) : holidaysQuery.isError ? (
            <ErrorAlert
              error={holidaysQuery.error}
              title="Unable to load holidays"
              onRetry={() => holidaysQuery.refetch()}
            />
          ) : (
            <>
              <MonthCalendar
                compact
                year={calYear}
                month={calMonth}
                onMonthChange={(nextY, nextM) => {
                  setCalYear(nextY);
                  setCalMonth(nextM);
                }}
                eventsByDate={holidayEventsByDate}
                selectedDate={selectedHolidayDate}
                onSelectDate={setSelectedHolidayDate}
              />

              {selectedDayHolidays.length > 0 && (
                <div className="mt-3 rounded-xl bg-accent-50 px-3 py-2 text-xs text-accent-900 dark:bg-accent-950/50 dark:text-accent-200">
                  <div className="font-semibold">{formatDate(selectedHolidayDate)}</div>
                  {selectedDayHolidays.map((h) => (
                    <div key={h.id}>
                      {h.name} ({h.holidayType})
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
                <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Upcoming Holidays ({calYear})
                </div>
                {upcomingHolidays.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No remaining holidays listed for {calYear}.
                  </p>
                ) : (
                  <ul className="space-y-2 text-xs">
                    {upcomingHolidays.map((h) => (
                      <li
                        key={h.id}
                        className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/60"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-slate-900 dark:text-white">
                            {h.name}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {formatDate(h.holidayDate)}
                          </div>
                        </div>
                        <Badge value={h.holidayType} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </section>

        {/* Pinned Announcements */}
        <section className="surface-card p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 font-display text-sm font-bold text-slate-900 dark:text-white">
              <Pin className="h-4 w-4 text-accent-600 dark:text-accent-400" />
              Pinned Announcements
            </h2>
            <Link
              to="/hr-desk"
              className="text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300"
            >
              HR Desk
            </Link>
          </div>

          {announcementsQuery.isLoading ? (
            <div className="space-y-2">
              <SkeletonBlock className="h-16 w-full" />
              <SkeletonBlock className="h-16 w-full" />
            </div>
          ) : announcementsQuery.isError ? (
            <ErrorAlert
              error={announcementsQuery.error}
              title="Failed to load announcements"
              onRetry={() => announcementsQuery.refetch()}
            />
          ) : pinnedAnnouncements.length === 0 ? (
            <EmptyState message="No pinned announcements." />
          ) : (
            <ul className="space-y-2.5">
              {pinnedAnnouncements.map((a) => (
                <li
                  key={a.id}
                  className="rounded-xl border border-brand-200/70 bg-brand-50/40 p-3 dark:border-brand-800/50 dark:bg-brand-950/30"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      {a.title}
                    </span>
                    <Badge value={a.category} />
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-600 dark:text-slate-300">
                    {a.content}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Upcoming Events & Meetings (GET /api/v1/meetings/upcoming) */}
        <section className="surface-card p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-slate-900">
              Upcoming Events &amp; Meetings
            </h2>
          </div>
          {meetingsQuery.isLoading ? (
            <SkeletonBlock className="h-20 w-full" />
          ) : (meetingsQuery.data ?? []).length === 0 ? (
            <EmptyState message="No upcoming meetings or company events." />
          ) : (
            <ul className="space-y-2 text-xs">
              {(meetingsQuery.data ?? []).slice(0, 4).map((m) => (
                <li key={m.id} className="rounded-xl bg-slate-50 px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-semibold text-slate-900">{m.title}</span>
                    <Badge value={m.meetingType} />
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    {formatDateTime(m.startTime)} • {m.organizerName}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </aside>

      {/* Confirm Leave Review Modal */}
      <Modal
        open={!!leaveReviewTarget}
        onClose={() => setLeaveReviewTarget(null)}
        title={`${leaveReviewTarget?.decision === 'APPROVED' ? 'Approve' : 'Reject'} Leave Request`}
      >
        {leaveReviewTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              leaveReviewMutation.mutate({
                id: leaveReviewTarget.item.id,
                decision: leaveReviewTarget.decision,
                remark: leaveRemark.trim() || undefined,
              });
            }}
            className="space-y-4"
          >
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800/60">
              <div className="font-semibold text-slate-900 dark:text-white">
                {leaveReviewTarget.item.employeeName} ({leaveReviewTarget.item.leaveType})
              </div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {formatDate(leaveReviewTarget.item.startDate)} →{' '}
                {formatDate(leaveReviewTarget.item.endDate)} ({leaveReviewTarget.item.totalDays}d)
              </div>
            </div>
            <FormField label="Reviewer Remark (optional)">
              <textarea
                rows={3}
                maxLength={300}
                value={leaveRemark}
                onChange={(e) => setLeaveRemark(e.target.value)}
                className="input-field"
              />
            </FormField>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setLeaveReviewTarget(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant={leaveReviewTarget.decision === 'REJECTED' ? 'danger' : 'primary'}
                disabled={leaveReviewMutation.isPending}
              >
                {leaveReviewMutation.isPending
                  ? 'Submitting...'
                  : `Confirm ${leaveReviewTarget.decision}`}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Confirm Regularization Review Modal */}
      <Modal
        open={!!regReviewTarget}
        onClose={() => setRegReviewTarget(null)}
        title={`${regReviewTarget?.decision === 'APPROVED' ? 'Approve' : 'Reject'} Regularization`}
      >
        {regReviewTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              regReviewMutation.mutate({
                id: regReviewTarget.item.id,
                decision: regReviewTarget.decision,
                remark: regRemark.trim() || undefined,
              });
            }}
            className="space-y-4"
          >
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800/60">
              <div className="font-semibold text-slate-900 dark:text-white">
                {regReviewTarget.item.employeeName} • {formatDate(regReviewTarget.item.workDate)}
              </div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {regReviewTarget.item.requestedStatus} ({regReviewTarget.item.requestedWorkMode},{' '}
                {regReviewTarget.item.requestedHours}h)
              </div>
            </div>
            <FormField label="Reviewer Remark (optional)">
              <textarea
                rows={2}
                maxLength={300}
                value={regRemark}
                onChange={(e) => setRegRemark(e.target.value)}
                className="input-field"
              />
            </FormField>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setRegReviewTarget(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant={regReviewTarget.decision === 'REJECTED' ? 'danger' : 'primary'}
                disabled={regReviewMutation.isPending}
              >
                {regReviewMutation.isPending
                  ? 'Submitting...'
                  : `Confirm ${regReviewTarget.decision}`}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Confirm Verify Document Dialog */}
      <ConfirmDialog
        open={!!verifyDocTarget}
        onClose={() => setVerifyDocTarget(null)}
        onConfirm={() => verifyDocTarget && verifyDocMutation.mutate(verifyDocTarget.id)}
        title="Verify HR Document"
        message={`Mark "${verifyDocTarget?.title || ''}" for ${verifyDocTarget?.employeeName || ''} as verified?`}
        confirmLabel="Verify Document"
        variant="primary"
        loading={verifyDocMutation.isPending}
      />

      {/* Assign Onboarding Task Modal */}
      <Modal
        open={onboardingModalOpen}
        onClose={() => setOnboardingModalOpen(false)}
        title="Assign Onboarding Task"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!onboardingForm.userId || !onboardingForm.title.trim()) return;
            createOnboardingMutation.mutate();
          }}
          className="space-y-4"
        >
          <FormField label="Employee" required>
            <select
              required
              value={onboardingForm.userId}
              onChange={(e) =>
                setOnboardingForm((f) => ({ ...f, userId: Number(e.target.value) }))
              }
              className="input-field"
            >
              <option value={0}>Select employee...</option>
              {(onboardingUsersQuery.data ?? [])
                .filter((u) => u.active)
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.employeeCode} — {u.fullName}
                  </option>
                ))}
            </select>
          </FormField>
          <FormField label="Task Title" required>
            <input
              required
              maxLength={180}
              value={onboardingForm.title}
              onChange={(e) => setOnboardingForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="Complete Bank Account & PF UAN Nomination"
              className="input-field"
            />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Category">
              <input
                maxLength={40}
                value={onboardingForm.category}
                onChange={(e) => setOnboardingForm((f) => ({ ...f, category: e.target.value }))}
                placeholder="FINANCE / IT / KYC"
                className="input-field"
              />
            </FormField>
            <FormField label="Due Date">
              <input
                type="date"
                value={onboardingForm.dueDate}
                onChange={(e) => setOnboardingForm((f) => ({ ...f, dueDate: e.target.value }))}
                className="input-field"
              />
            </FormField>
          </div>
          <FormField label="Notes">
            <textarea
              rows={2}
              maxLength={400}
              value={onboardingForm.notes}
              onChange={(e) => setOnboardingForm((f) => ({ ...f, notes: e.target.value }))}
              className="input-field"
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setOnboardingModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={
                createOnboardingMutation.isPending ||
                !onboardingForm.userId ||
                !onboardingForm.title.trim()
              }
            >
              {createOnboardingMutation.isPending ? 'Assigning...' : 'Assign Task'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
