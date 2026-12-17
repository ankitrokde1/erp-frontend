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
import { useTheme } from '../../context/themeContextValue';
import type { ProjectResponse, TaskResponse } from '../../types/erp';
import { formatCurrency } from '../../utils/format';
import { DonutChart, type DonutSlice } from '../ui/DonutChart';

interface PmChartsProps {
  tasks: TaskResponse[];
  projects: ProjectResponse[];
  tasksLoading?: boolean;
  projectsLoading?: boolean;
}

export default function PmCharts({
  tasks,
  projects,
  tasksLoading = false,
  projectsLoading = false,
}: PmChartsProps) {
  const { roleTheme } = useTheme();
  const colors = roleTheme.chartColors;

  const axisColor = '#64748b';
  const gridColor = '#e2e8f0';
  const tooltipStyle = {
    backgroundColor: '#ffffff',
    borderColor: '#e2e8f0',
    borderRadius: '0.5rem',
    color: '#0f172a',
    fontSize: '12px',
  };

  const countByStatus = (status: TaskResponse['status']) =>
    tasks.filter((t) => t.status === status).length;

  const donutData: DonutSlice[] = [
    { name: 'Done', value: countByStatus('DONE'), color: colors.success },
    { name: 'In Progress', value: countByStatus('IN_PROGRESS'), color: colors.primary },
    { name: 'In Review', value: countByStatus('IN_REVIEW'), color: '#4f46e5' },
    { name: 'QA Testing', value: countByStatus('QA_TESTING'), color: '#7c3aed' },
    { name: 'Blocked', value: countByStatus('BLOCKED'), color: colors.danger },
    { name: 'To Do', value: countByStatus('TODO'), color: colors.neutral },
  ];

  const budgetProjects = projects
    .filter(
      (p) =>
        (p.budgetAmount ?? 0) > 0 ||
        (p.invoicedAmount ?? 0) > 0 ||
        (p.paidAmount ?? 0) > 0,
    )
    .slice(0, 7)
    .map((p) => ({
      code: p.projectCode,
      name: p.name,
      Budget: p.budgetAmount ?? 0,
      Invoiced: p.invoicedAmount ?? 0,
      Paid: p.paidAmount ?? 0,
    }));

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="lg:col-span-5">
        <DonutChart
          title="Tasks Overview"
          subtitle="All tasks across every project"
          data={donutData}
          centerValue={tasks.length}
          centerLabel="Total Tasks"
          loading={tasksLoading}
          emptyMessage="No project tasks created yet."
        />
      </div>

      <section className="surface-card p-5 lg:col-span-7">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Project Budget vs Invoiced vs Paid
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Financial utilization per project ({budgetProjects.length} shown)
            </p>
          </div>
        </div>

        {projectsLoading ? (
          <div className="h-56 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
        ) : budgetProjects.length === 0 ? (
          <div className="flex h-56 items-center justify-center text-xs text-slate-500 dark:text-slate-400">
            No project budget or billing figures available yet.
          </div>
        ) : (
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={budgetProjects}
                margin={{ top: 8, right: 12, left: 4, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="code"
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) =>
                    v >= 100000
                      ? `${(v / 100000).toFixed(1)}L`
                      : v >= 1000
                        ? `${(v / 1000).toFixed(0)}k`
                        : String(v)
                  }
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value) => formatCurrency(Number(value ?? 0))}
                  labelFormatter={(label, payload) => {
                    const row = payload?.[0]?.payload as { name?: string } | undefined;
                    return row?.name ? `${label} — ${row.name}` : String(label);
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Budget" fill={colors.primary} radius={[4, 4, 0, 0]} />
                <Bar dataKey="Invoiced" fill={colors.secondary} radius={[4, 4, 0, 0]} />
                <Bar dataKey="Paid" fill={colors.success} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>
    </div>
  );
}
