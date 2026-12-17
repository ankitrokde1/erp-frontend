import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { adminApi } from '../../api/admin.api';
import { hrApi } from '../../api/hr.api';
import { leavesApi } from '../../api/leaves.api';
import { MONTH_NAMES } from '../../constants/enums';
import { useAllPages } from '../../hooks/useAllPages';
import type { LeaveResponse, LeaveType } from '../../types/erp';
import { getLocalTodayIso } from '../../utils/date';
import { formatDate } from '../../utils/format';
import { EmptyState } from '../ui/EmptyState';
import { ErrorAlert } from '../ui/ErrorAlert';
import { SkeletonBlock } from '../ui/Skeleton';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const LEAVE_BAR_STYLES: Record<LeaveType, { approved: string; pending: string; label: string }> = {
  CASUAL: {
    approved: 'bg-brand-600 text-[var(--brand-on-primary)] border border-brand-700/20',
    pending:
      'bg-brand-100 text-brand-900 border border-dashed border-brand-500 dark:bg-brand-900/50 dark:text-brand-100',
    label: 'Casual',
  },
  EARNED: {
    approved: 'bg-emerald-600 text-white border border-emerald-700/30',
    pending:
      'bg-emerald-100 text-emerald-900 border border-dashed border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-200',
    label: 'Earned',
  },
  SICK: {
    approved: 'bg-accent-600 text-white border border-accent-700/30',
    pending:
      'bg-accent-100 text-accent-900 border border-dashed border-accent-500 dark:bg-accent-950/60 dark:text-accent-200',
    label: 'Sick',
  },
  UNPAID: {
    approved: 'bg-slate-600 text-white border border-slate-700/30',
    pending:
      'bg-slate-200 text-slate-900 border border-dashed border-slate-500 dark:bg-slate-700 dark:text-slate-100',
    label: 'Unpaid',
  },
};

interface ClippedBar {
  leave: LeaveResponse;
  startDay: number;
  endDay: number;
}

export default function PlannedAbsencesTimeline() {
  const today = new Date();
  const todayIso = getLocalTodayIso();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth()); // 0-indexed
  const [deptFilter, setDeptFilter] = useState('');

  const usersQuery = useAllPages(
    ['users', 'all-options'],
    (p, s) => adminApi.listUsers({ page: p, size: s }),
    { staleTime: 120_000 },
  );

  const deptsQuery = useQuery({
    queryKey: ['admin', 'departments'],
    queryFn: adminApi.listDepartments,
    staleTime: 300_000,
  });

  const approvedLeavesQuery = useAllPages(
    ['leaves', 'timeline', 'APPROVED'],
    (p, s) => leavesApi.listAll({ status: 'APPROVED', page: p, size: s }),
    { staleTime: 60_000 },
  );

  const pendingLeavesQuery = useAllPages(
    ['leaves', 'timeline', 'PENDING'],
    (p, s) => leavesApi.listAll({ status: 'PENDING', page: p, size: s }),
    { staleTime: 60_000 },
  );

  const holidaysQuery = useQuery({
    queryKey: ['hr', 'holidays', year],
    queryFn: () => hrApi.listHolidays(year),
    staleTime: 300_000,
  });

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthStartIso = `${year}-${pad2(month + 1)}-01`;
  const monthEndIso = `${year}-${pad2(month + 1)}-${pad2(daysInMonth)}`;

  const holidayMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const h of holidaysQuery.data || []) {
      map.set(h.holidayDate, h.name);
    }
    return map;
  }, [holidaysQuery.data]);

  const dayColumns = useMemo(() => {
    return Array.from({ length: daysInMonth }, (_, i) => {
      const day = i + 1;
      const iso = `${year}-${pad2(month + 1)}-${pad2(day)}`;
      const dt = new Date(year, month, day);
      const dow = dt.getDay();
      const isWeekend = dow === 0 || dow === 6;
      const holidayName = holidayMap.get(iso);
      return {
        day,
        iso,
        weekday: WEEKDAY_SHORT[dow],
        isWeekend,
        holidayName,
        isToday: iso === todayIso,
      };
    });
  }, [year, month, daysInMonth, holidayMap, todayIso]);

  const timelineRows = useMemo(() => {
    const allEmployees = (usersQuery.data || []).filter((u) => {
      if (!u.active) return false;
      if (deptFilter && u.departmentCode !== deptFilter) return false;
      return true;
    });

    const combinedLeaves = [
      ...(approvedLeavesQuery.data || []),
      ...(pendingLeavesQuery.data || []),
    ].filter((lr) => lr.startDate <= monthEndIso && lr.endDate >= monthStartIso);

    const leavesByEmployee = new Map<number, ClippedBar[]>();
    for (const lr of combinedLeaves) {
      const clippedStart = lr.startDate < monthStartIso ? monthStartIso : lr.startDate;
      const clippedEnd = lr.endDate > monthEndIso ? monthEndIso : lr.endDate;
      const startDay = Number(clippedStart.slice(8, 10));
      const endDay = Number(clippedEnd.slice(8, 10));
      if (!leavesByEmployee.has(lr.employeeId)) leavesByEmployee.set(lr.employeeId, []);
      leavesByEmployee.get(lr.employeeId)!.push({ leave: lr, startDay, endDay });
    }

    return allEmployees
      .map((emp) => {
        const bars = (leavesByEmployee.get(emp.id) || []).sort((a, b) => a.startDay - b.startDay);
        return { emp, bars };
      })
      .sort((a, b) => {
        if (b.bars.length !== a.bars.length) return b.bars.length - a.bars.length;
        return a.emp.fullName.localeCompare(b.emp.fullName);
      });
  }, [
    usersQuery.data,
    deptFilter,
    approvedLeavesQuery.data,
    pendingLeavesQuery.data,
    monthStartIso,
    monthEndIso,
  ]);

  const handlePrevMonth = () => {
    if (month === 0) {
      setYear((y) => y - 1);
      setMonth(11);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (month === 11) {
      setYear((y) => y + 1);
      setMonth(0);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const isLoading =
    usersQuery.isLoading || approvedLeavesQuery.isLoading || pendingLeavesQuery.isLoading;
  const error = usersQuery.error || approvedLeavesQuery.error || pendingLeavesQuery.error;

  const gridTemplate = `210px repeat(${daysInMonth}, minmax(36px, 1fr))`;

  return (
    <section className="surface-card overflow-hidden">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Planned Absences
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Monthly leave timeline across active employees (weekends &amp; holidays hatched).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter planned absences by department"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="input-field w-44 py-1.5 text-xs"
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

          <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-1.5 py-1 dark:border-slate-700 dark:bg-slate-800">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Previous month"
              className="rounded-lg p-1 text-slate-600 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="inline-flex items-center gap-1.5 px-2 text-xs font-bold text-slate-800 dark:text-slate-100">
              <Calendar className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" />
              {MONTH_NAMES[month]} {year}
            </span>
            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Next month"
              className="rounded-lg p-1 text-slate-600 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <Link
            to="/leaves"
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-brand-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-brand-300 dark:hover:bg-slate-700"
          >
            View all
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 border-b border-slate-100 bg-slate-50/70 px-5 py-2 text-[11px] dark:border-slate-800 dark:bg-slate-900/50">
        {(['CASUAL', 'EARNED', 'SICK', 'UNPAID'] as LeaveType[]).map((type) => (
          <span key={type} className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span className={`h-2.5 w-4 rounded-full ${LEAVE_BAR_STYLES[type].approved}`} />
            {LEAVE_BAR_STYLES[type].label}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
          <span className="h-2.5 w-4 rounded-full border border-dashed border-brand-500 bg-brand-100 dark:bg-brand-900/50" />
          Pending
        </span>
        <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
          <span className="bg-hatch h-2.5 w-4 rounded border border-slate-300 dark:border-slate-700" />
          Weekend / Holiday
        </span>
      </div>

      {error ? (
        <div className="p-4">
          <ErrorAlert
            error={error}
            title="Unable to load planned absences"
            onRetry={() => {
              usersQuery.refetch();
              approvedLeavesQuery.refetch();
              pendingLeavesQuery.refetch();
            }}
          />
        </div>
      ) : isLoading ? (
        <div className="space-y-3 p-5">
          <SkeletonBlock className="h-8 w-full" />
          <SkeletonBlock className="h-12 w-full" />
          <SkeletonBlock className="h-12 w-full" />
          <SkeletonBlock className="h-12 w-full" />
        </div>
      ) : timelineRows.length === 0 ? (
        <EmptyState message="No active employees match the selected department." />
      ) : (
        <div className="max-h-[420px] overflow-auto">
          <div className="min-w-[1100px]">
            {/* Day Columns Header */}
            <div
              className="sticky top-0 z-30 grid border-b border-slate-200 bg-slate-50 text-center text-[11px] dark:border-slate-800 dark:bg-slate-900"
              style={{ gridTemplateColumns: gridTemplate }}
            >
              <div className="sticky left-0 z-40 flex items-center border-r border-slate-200 bg-slate-50 px-4 py-2.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                Employees ({timelineRows.length})
              </div>
              {dayColumns.map((col) => (
                <div
                  key={col.iso}
                  title={col.holidayName ? `Holiday: ${col.holidayName}` : col.iso}
                  className={`relative flex flex-col items-center justify-center border-r border-slate-100 py-1.5 dark:border-slate-800 ${
                    col.isWeekend || col.holidayName ? 'bg-hatch' : ''
                  }`}
                >
                  <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500">
                    {col.weekday}
                  </span>
                  <span
                    className={`mt-0.5 flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${
                      col.isToday
                        ? 'bg-brand-600 text-[var(--brand-on-primary)] shadow-sm'
                        : col.holidayName
                          ? 'bg-accent-100 text-accent-700 dark:bg-accent-950/70 dark:text-accent-300'
                          : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {col.day}
                  </span>
                </div>
              ))}
            </div>

            {/* Employee Timeline Rows */}
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {timelineRows.map(({ emp, bars }) => {
                const initials = emp.fullName
                  .split(' ')
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((p) => p[0]?.toUpperCase() || '')
                  .join('');

                return (
                  <div
                    key={emp.id}
                    className="relative grid items-stretch"
                    style={{ gridTemplateColumns: gridTemplate }}
                  >
                    {/* Sticky Employee Info Cell */}
                    <div className="sticky left-0 z-20 flex items-center gap-2.5 border-r border-slate-200 bg-white px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700 dark:bg-brand-900/60 dark:text-brand-200">
                        {initials || 'EM'}
                      </div>
                      <div className="min-w-0">
                        <Link
                          to={`/hr/employees/${emp.id}`}
                          className="block truncate text-xs font-semibold text-slate-900 hover:text-brand-700 dark:text-white dark:hover:text-brand-300"
                        >
                          {emp.fullName}
                        </Link>
                        <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {emp.designation || emp.departmentCode || emp.employeeCode}
                        </div>
                      </div>
                    </div>

                    {/* Day Cell Grid Background (hatched weekends/holidays + Today dashed line) */}
                    {dayColumns.map((col) => (
                      <div
                        key={col.iso}
                        style={{ gridColumn: col.day + 1, gridRow: 1 }}
                        className={`relative min-h-[52px] border-r border-slate-100 dark:border-slate-800/80 ${
                          col.isWeekend || col.holidayName ? 'bg-hatch' : ''
                        }`}
                      >
                        {col.isToday && (
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-y-0 left-1/2 z-10 border-l-2 border-dashed border-brand-600 dark:border-brand-400"
                          />
                        )}
                      </div>
                    ))}

                    {/* Overlapping Leave Bars */}
                    {bars.length > 0 && (
                      <div
                        className="pointer-events-none relative z-10 col-span-full grid content-center gap-1 py-1.5"
                        style={{
                          gridTemplateColumns: gridTemplate,
                          gridRow: 1,
                        }}
                      >
                        {bars.map(({ leave, startDay, endDay }, idx) => {
                          const styleDef = LEAVE_BAR_STYLES[leave.leaveType];
                          const isPending = leave.status === 'PENDING';
                          const statusLabel = isPending ? 'Pending' : 'Approved';
                          return (
                            <div
                              key={leave.id}
                              style={{
                                gridColumn: `${startDay + 1} / ${endDay + 2}`,
                                gridRow: idx + 1,
                              }}
                              title={`${leave.employeeName} — ${styleDef.label} Leave (${statusLabel}) • ${formatDate(leave.startDate)} → ${formatDate(leave.endDate)} (${leave.totalDays}d): ${leave.reason}`}
                              className={`pointer-events-auto mx-0.5 flex items-center justify-between gap-1.5 overflow-hidden rounded-full px-2.5 py-1 text-[11px] font-semibold shadow-sm ${
                                isPending ? styleDef.pending : styleDef.approved
                              }`}
                            >
                              <span className="truncate">
                                {styleDef.label} Leave ({leave.totalDays}d)
                              </span>
                              <span
                                className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                                  isPending
                                    ? 'bg-white/80 text-slate-800 dark:bg-slate-900/70 dark:text-slate-100'
                                    : 'bg-white/20 text-white'
                                }`}
                              >
                                {statusLabel}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
