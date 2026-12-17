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

interface SupportChartsProps {
  tasks: TaskResponse[];
  loading?: boolean;
}

const PRIORITY_COLORS: Record<TaskPriority, string> = {
  CRITICAL: '#dc2626',
  HIGH: '#ea580c',
  MEDIUM: '#0284c7',
  LOW: '#64748b',
};

export default function SupportCharts({ tasks, loading = false }: SupportChartsProps) {
  const { roleTheme } = useTheme();
  const colors = roleTheme.chartColors;

  const tickets = tasks.filter((t) => t.taskType === 'SUPPORT_TICKET');
  const countByStatus = (status: TaskResponse['status']) =>
    tickets.filter((t) => t.status === status).length;

  const statusSlices: DonutSlice[] = [
    { name: 'To Do', value: countByStatus('TODO'), color: colors.neutral },
    { name: 'In Progress', value: countByStatus('IN_PROGRESS'), color: colors.primary },
    { name: 'In Review', value: countByStatus('IN_REVIEW'), color: colors.secondary },
    { name: 'QA Testing', value: countByStatus('QA_TESTING'), color: '#7c3aed' },
    { name: 'Blocked', value: countByStatus('BLOCKED'), color: colors.danger },
    { name: 'Done', value: countByStatus('DONE'), color: colors.success },
  ];

  const priorityOrder: TaskPriority[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
  const priorityData = priorityOrder.map((p) => ({
    priority: p,
    Tickets: tickets.filter((t) => t.priority === p).length,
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
        title="Support Tickets by Status"
        subtitle="Real SUPPORT_TICKET items assigned to you"
        data={statusSlices}
        centerValue={tickets.length}
        centerLabel="Total Tickets"
        loading={loading}
        emptyMessage="No SUPPORT_TICKET items assigned to you."
      />

      <section className="surface-card p-5">
        <div className="mb-3">
          <h3 className="font-display text-sm font-bold text-slate-900">
            Tickets by Priority
          </h3>
          <p className="text-xs text-slate-500">
            Severity breakdown across your real support queue
          </p>
        </div>
        {loading ? (
          <div className="h-52 animate-pulse rounded-lg bg-slate-100" />
        ) : tasks.length === 0 ? (
          <div className="flex h-52 items-center justify-center text-xs text-slate-500">
            No assigned tasks or tickets to chart yet.
          </div>
        ) : (
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={priorityData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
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
                <Bar dataKey="Tickets" radius={[6, 6, 0, 0]}>
                  {priorityData.map((entry) => (
                    <Cell key={entry.priority} fill={entry.fill} />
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
