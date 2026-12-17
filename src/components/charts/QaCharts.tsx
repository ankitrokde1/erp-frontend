import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTheme } from '../../context/themeContextValue';
import type { TaskPriority, TaskResponse } from '../../types/erp';
import { DonutChart, type DonutSlice } from '../ui/DonutChart';

interface QaChartsProps {
  tasks: TaskResponse[];
  loading?: boolean;
}

const PRIORITY_COLORS: Record<TaskPriority, string> = {
  CRITICAL: '#dc2626',
  HIGH: '#ea580c',
  MEDIUM: '#eab308',
  LOW: '#64748b',
};

export default function QaCharts({ tasks, loading = false }: QaChartsProps) {
  const { roleTheme } = useTheme();
  const colors = roleTheme.chartColors;

  const bugTasks = tasks.filter((t) => t.taskType === 'BUG');
  const countBugStatus = (s: TaskResponse['status']) =>
    bugTasks.filter((t) => t.status === s).length;

  const bugStatusData: DonutSlice[] = [
    { name: 'QA Testing', value: countBugStatus('QA_TESTING'), color: '#7c3aed' },
    { name: 'In Review', value: countBugStatus('IN_REVIEW'), color: '#4f46e5' },
    { name: 'In Progress', value: countBugStatus('IN_PROGRESS'), color: colors.primary },
    { name: 'Blocked', value: countBugStatus('BLOCKED'), color: colors.danger },
    { name: 'To Do', value: countBugStatus('TODO'), color: colors.neutral },
    { name: 'Done', value: countBugStatus('DONE'), color: colors.success },
  ];

  const priorityOrder: TaskPriority[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
  const bugPriorityData = priorityOrder.map((p) => ({
    priority: p,
    Bugs: bugTasks.filter((t) => t.priority === p).length,
    AllTasks: tasks.filter((t) => t.priority === p).length,
    fill: PRIORITY_COLORS[p],
  }));

  const tooltipStyle = {
    backgroundColor: '#ffffff',
    borderColor: '#e2e8f0',
    borderRadius: '0.5rem',
    color: '#0f172a',
    fontSize: '12px',
  };

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <DonutChart
        title="Bugs by Status"
        subtitle="Real BUG tasks assigned to you"
        data={bugStatusData}
        centerValue={bugTasks.length}
        centerLabel="Total Bugs"
        loading={loading}
        emptyMessage="No BUG tasks assigned to you."
      />

      <section className="surface-card p-5">
        <div className="mb-3">
          <h3 className="font-display text-sm font-bold text-slate-900">
            Bugs &amp; QA Tasks by Priority
          </h3>
          <p className="text-xs text-slate-500">
            Severity breakdown across your assigned queue
          </p>
        </div>
        {loading ? (
          <div className="h-52 animate-pulse rounded-lg bg-slate-100" />
        ) : tasks.length === 0 ? (
          <div className="flex h-52 items-center justify-center text-xs text-slate-500">
            No assigned tasks to chart yet.
          </div>
        ) : (
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bugPriorityData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="priority"
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="Bugs" radius={[6, 6, 0, 0]}>
                  {bugPriorityData.map((row) => (
                    <Cell key={row.priority} fill={row.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>
    </div>
  );
}
