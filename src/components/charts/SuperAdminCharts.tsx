import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTheme } from '../../context/themeContextValue';
import type { DashboardSummaryResponse } from '../../types/erp';
import { formatCurrency } from '../../utils/format';

interface SuperAdminChartsProps {
  summary: DashboardSummaryResponse;
}

export default function SuperAdminCharts({ summary }: SuperAdminChartsProps) {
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

  const billed = summary.totalBilledAmount ?? 0;
  const collected = summary.totalCollectedAmount ?? 0;
  const outstanding = summary.totalOutstandingAmount ?? 0;

  const billingData = [
    { name: 'Billed', amount: billed, fill: colors.primary },
    { name: 'Collected', amount: collected, fill: colors.success },
    { name: 'Outstanding', amount: outstanding, fill: colors.warning },
  ];

  const totalHours = summary.totalLoggedHours ?? 0;
  const billableHours = summary.billableLoggedHours ?? 0;
  const nonBillableHours = Math.max(0, Number((totalHours - billableHours).toFixed(2)));

  const hoursData = [
    { name: 'Billable', value: billableHours, fill: colors.success },
    { name: 'Non-Billable', value: nonBillableHours, fill: colors.neutral },
  ].filter((d) => d.value > 0);

  const openTasks = summary.openTasks ?? 0;
  const blockedTasks = summary.blockedTasks ?? 0;
  const activeProjects = summary.activeProjects ?? 0;
  const otherProjects = Math.max(0, (summary.totalProjects ?? 0) - activeProjects);
  const overdueInvoices = summary.overdueInvoices ?? 0;
  const otherInvoices = Math.max(0, (summary.totalInvoices ?? 0) - overdueInvoices);

  const opsBreakdownData = [
    {
      category: 'Projects',
      Primary: activeProjects,
      Secondary: otherProjects,
      primaryLabel: 'In Progress',
      secondaryLabel: 'Other Statuses',
    },
    {
      category: 'Tasks',
      Primary: openTasks,
      Secondary: blockedTasks,
      primaryLabel: 'Open',
      secondaryLabel: 'Blocked',
    },
    {
      category: 'Invoices',
      Primary: otherInvoices,
      Secondary: overdueInvoices,
      primaryLabel: 'Current / Paid',
      secondaryLabel: 'Overdue',
    },
  ];

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      {/* Financial Summary Bar Chart */}
      <div className="surface-card p-5">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Billing &amp; Collections
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Organization-wide totals (INR)
            </p>
          </div>
        </div>
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={billingData} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis dataKey="name" tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis
                tick={{ fill: axisColor, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v: number) =>
                  v >= 100000 ? `${(v / 100000).toFixed(1)}L` : v >= 1000 ? `${(v / 1000).toFixed(0)}k` : String(v)
                }
              />
              <Tooltip
                contentStyle={tooltipStyle}
                formatter={(val) => [formatCurrency(Number(val ?? 0)), 'Amount']}
              />
              <Bar dataKey="amount" radius={[8, 8, 0, 0]}>
                {billingData.map((entry) => (
                  <Cell key={entry.name} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Logged Hours Donut */}
      <div className="surface-card p-5">
        <div className="mb-3">
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Logged Hours Split
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Total logged: {totalHours}h across all projects
          </p>
        </div>
        <div className="h-60 w-full">
          {hoursData.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-slate-400">
              No timesheet hours logged yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={hoursData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={52}
                  outerRadius={80}
                  paddingAngle={4}
                >
                  {hoursData.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(val) => [`${val ?? 0}h`, 'Hours']}
                />
                <Legend wrapperStyle={{ fontSize: '12px', color: axisColor }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Operations Breakdown Bar Chart */}
      <div className="surface-card p-5">
        <div className="mb-3">
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Delivery &amp; Risk Breakdown
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Active vs. attention-needed counts
          </p>
        </div>
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={opsBreakdownData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis dataKey="category" tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: '12px', color: axisColor }} />
              <Bar
                dataKey="Primary"
                name="Active / Current"
                fill={colors.primary}
                radius={[6, 6, 0, 0]}
              />
              <Bar
                dataKey="Secondary"
                name="Other / Attention"
                fill={colors.danger}
                radius={[6, 6, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
