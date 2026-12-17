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
import { MONTH_NAMES } from '../../constants/enums';
import { useTheme } from '../../context/themeContextValue';
import { useWithSeedFallback } from '../../hooks/useWithSeedFallback';
import { getSprintVelocitySeed, getTaskActivitySeed } from '../../seed/devQaSupportSeed';
import type { SprintVelocityPoint, TaskActivityDay } from '../../seed/types';
import type { TimesheetResponse } from '../../types/erp';
import { addDaysIso, getLocalTodayIso } from '../../utils/date';
import { DemoBadge } from '../ui/DemoBadge';

interface DeveloperChartsProps {
  timesheets: TimesheetResponse[];
  timesheetsLoading?: boolean;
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
    const [, m, d] = iso.split('-').map(Number);
    const dayLogs = timesheets.filter((ts) => ts.workDate === iso);
    const billable = dayLogs
      .filter((ts) => ts.billable)
      .reduce((s, ts) => s + ts.hoursLogged, 0);
    const nonBillable = dayLogs
      .filter((ts) => !ts.billable)
      .reduce((s, ts) => s + ts.hoursLogged, 0);
    return {
      day: `${d} ${MONTH_NAMES[m - 1]}`,
      Billable: Number(billable.toFixed(2)),
      NonBillable: Number(nonBillable.toFixed(2)),
    };
  });

  // Seed-backed task activity + sprint velocity (guarded by VITE_ENABLE_SEED_DATA)
  const activityFallback = useWithSeedFallback<TaskActivityDay[]>({
    endpointKey: 'TASK_ACTIVITY_DAILY',
    queryKey: ['tasks', 'activity-seed', 'dev'],
    seedFn: getTaskActivitySeed,
  });

  const velocityFallback = useWithSeedFallback<SprintVelocityPoint[]>({
    endpointKey: 'SPRINT_VELOCITY',
    queryKey: ['sprints', 'velocity-seed', 'dev'],
    seedFn: getSprintVelocitySeed,
  });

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

      {/* Seed Task Activity / Sprint Velocity */}
      <section className="surface-card p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold text-slate-900">
              Engineering Task Activity &amp; Velocity
            </h3>
            <p className="text-xs text-slate-500">
              Daily delivery cadence (awaiting status-history endpoint)
            </p>
          </div>
          {activityFallback.isSeed && <DemoBadge />}
        </div>

        {activityFallback.unavailable || !activityFallback.data ? (
          <div className="flex h-56 items-center justify-center rounded-lg border border-dashed border-slate-200 px-4 text-center text-xs text-slate-500">
            Not available yet — backend task activity &amp; sprint velocity APIs are not exposed.
          </div>
        ) : (
          <div className="space-y-3">
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={activityFallback.data}
                  margin={{ top: 6, right: 8, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: axisColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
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
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
            {velocityFallback.data && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-600">
                {velocityFallback.data.slice(-3).map((s) => (
                  <span key={s.sprint}>
                    <strong>{s.sprint}:</strong> {s.completedPoints}/{s.plannedPoints} pts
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
