import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { sprintsApi } from '../../api/sprints.api';
import { tasksApi } from '../../api/tasks.api';
import { MONTH_NAMES } from '../../constants/enums';
import { useTheme } from '../../context/themeContextValue';
import type { TimesheetResponse } from '../../types/erp';
import { addDaysIso, getLocalTodayIso } from '../../utils/date';
import { ErrorAlert } from '../ui/ErrorAlert';

interface DeveloperChartsProps {
  timesheets: TimesheetResponse[];
  timesheetsLoading?: boolean;
}

function formatDayShort(iso: string): string {
  const [, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTH_NAMES[(m || 1) - 1]}`;
}

export default function DeveloperCharts({
  timesheets,
  timesheetsLoading = false,
}: DeveloperChartsProps) {
  const { roleTheme } = useTheme();
  const colors = roleTheme.chartColors;

  const axisColor = '#64748b';
  const gridColor = '#e2e8f0';
  const tooltipStyle = {
    backgroundColor: '#ffffff',
    borderColor: '#e2e8f0',
    borderRadius: '0.75rem',
    color: '#0f172a',
    fontSize: '12px',
  };

  // Real weekly hours chart from complete myTimesheets
  const todayIso = getLocalTodayIso();
  const weeklyData = Array.from({ length: 7 }, (_, idx) => {
    const iso = addDaysIso(todayIso, idx - 6);
    const dayLogs = timesheets.filter((ts) => ts.workDate === iso);
    const billable = dayLogs
      .filter((ts) => ts.billable)
      .reduce((s, ts) => s + ts.hoursLogged, 0);
    const nonBillable = dayLogs
      .filter((ts) => !ts.billable)
      .reduce((s, ts) => s + ts.hoursLogged, 0);
    return {
      day: formatDayShort(iso),
      Billable: Number(billable.toFixed(2)),
      NonBillable: Number(nonBillable.toFixed(2)),
    };
  });

  // Live backend endpoints (replacing previous TASK_ACTIVITY_DAILY & SPRINT_VELOCITY seeds)
  const activityQuery = useQuery({
    queryKey: ['tasks', 'activity', { days: 7, scope: 'my' }],
    queryFn: () => tasksApi.getActivity({ days: 7, scope: 'my' }),
    staleTime: 60_000,
  });

  const velocityQuery = useQuery({
    queryKey: ['sprints', 'velocity', { limit: 4 }],
    queryFn: () => sprintsApi.getVelocity({ limit: 4 }),
    staleTime: 60_000,
  });

  const activityData = (activityQuery.data ?? []).map((d) => ({
    ...d,
    label: formatDayShort(d.date),
  }));

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {/* Real Weekly Logged Hours */}
      <section className="surface-card p-5">
        <div className="mb-3">
          <h3 className="font-display text-sm font-bold text-slate-900">
            Weekly Logged Hours (Billable vs Non-Billable)
          </h3>
          <p className="text-xs text-slate-500">
            Last 7 days from your timesheet logs
          </p>
        </div>

        {timesheetsLoading ? (
          <div className="h-56 animate-pulse rounded-lg bg-slate-100" />
        ) : (
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="day"
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  unit="h"
                />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Billable" stackId="hrs" fill={colors.primary} radius={[0, 0, 0, 0]} />
                <Bar
                  dataKey="NonBillable"
                  name="Non-Billable"
                  stackId="hrs"
                  fill={colors.neutral}
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Real Task Activity + Sprint Velocity */}
      <section className="surface-card p-5">
        <div className="mb-3">
          <h3 className="font-display text-sm font-bold text-slate-900">
            Engineering Task Activity &amp; Sprint Velocity
          </h3>
          <p className="text-xs text-slate-500">
            7-day task delivery activity and recent sprint throughput
          </p>
        </div>

        {activityQuery.isLoading ? (
          <div className="h-56 animate-pulse rounded-lg bg-slate-100" />
        ) : activityQuery.isError ? (
          <ErrorAlert
            error={activityQuery.error}
            title="Unable to load task activity"
            onRetry={() => void activityQuery.refetch()}
          />
        ) : (
          <div className="space-y-3">
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={activityData} margin={{ top: 6, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: axisColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: axisColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="completed" name="Completed" stackId="act" fill={colors.success} />
                  <Bar
                    dataKey="inProgress"
                    name="In Progress"
                    stackId="act"
                    fill={colors.primary}
                  />
                  <Bar
                    dataKey="created"
                    name="Created"
                    stackId="act"
                    fill={colors.neutral}
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
            {(velocityQuery.data ?? []).length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-600">
                {(velocityQuery.data ?? []).slice(-3).map((s) => (
                  <span key={s.id}>
                    <strong>{s.sprintName}:</strong> {s.completedPoints}/{s.plannedPoints} pts
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
