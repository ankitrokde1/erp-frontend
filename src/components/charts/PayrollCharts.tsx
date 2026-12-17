import {
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTheme } from '../../context/themeContextValue';
import { formatCurrency } from '../../utils/format';
import { SkeletonChart } from '../ui/Skeleton';

export interface PayrollTrendPoint {
  period: string;
  gross: number;
  deductions: number;
  net: number;
  slips: number;
}

interface PayrollChartsProps {
  trendData: PayrollTrendPoint[];
  trendLoading: boolean;
  generatedCount: number;
  paidCount: number;
  monthLabel: string;
}

export default function PayrollCharts({
  trendData,
  trendLoading,
  generatedCount,
  paidCount,
  monthLabel,
}: PayrollChartsProps) {
  const { roleTheme } = useTheme();
  const gridColor = '#e2e8f0';
  const axisColor = '#64748b';
  const tooltipStyle = {
    backgroundColor: '#ffffff',
    borderColor: '#e2e8f0',
    borderRadius: '0.75rem',
    color: '#0f172a',
    fontSize: '12px',
  };

  const statusData = [
    { name: 'Paid', value: paidCount, color: roleTheme.chartColors.primary },
    { name: 'Generated (Pending)', value: generatedCount, color: roleTheme.chartColors.secondary },
  ].filter((d) => d.value > 0);

  const formatCompactInr = (val: number) => {
    if (val >= 100000) return `₹${(val / 100000).toFixed(1)}L`;
    if (val >= 1000) return `₹${(val / 1000).toFixed(0)}k`;
    return `₹${val}`;
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      {/* 6-Month Payroll Cost Trend */}
      <div className="lg:col-span-8">
        {trendLoading ? (
          <SkeletonChart />
        ) : (
          <section className="surface-card p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Payroll Cost Trend (Last 6 Months)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Monthly Gross Earnings, Net Payable, and Deductions up to {monthLabel}
                </p>
              </div>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendData} margin={{ top: 8, right: 16, left: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                  <XAxis dataKey="period" tick={{ fill: axisColor, fontSize: 11 }} />
                  <YAxis
                    tickFormatter={formatCompactInr}
                    tick={{ fill: axisColor, fontSize: 11 }}
                    width={58}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(val, name) => [
                      formatCurrency(Number(val ?? 0)),
                      String(name ?? ''),
                    ]}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line
                    type="monotone"
                    dataKey="gross"
                    name="Gross"
                    stroke={roleTheme.chartColors.primary}
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="net"
                    name="Net Pay"
                    stroke={roleTheme.chartColors.success}
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="deductions"
                    name="Deductions"
                    stroke={roleTheme.chartColors.secondary}
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}
      </div>

      {/* Payroll Status Overview */}
      <div className="lg:col-span-4">
        <section className="surface-card flex h-full flex-col justify-between p-5">
          <div>
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Payroll Status Overview
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">{monthLabel}</p>
          </div>

          {statusData.length === 0 ? (
            <div className="my-auto py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              No salary slips generated for {monthLabel}.
            </div>
          ) : (
            <>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={44}
                      outerRadius={68}
                      paddingAngle={3}
                    >
                      {statusData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(val, name) => [`${val ?? 0} slip(s)`, String(name ?? '')]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl bg-brand-50/70 px-3 py-2 dark:bg-brand-900/30">
                  <div className="text-slate-500 dark:text-slate-400">Paid</div>
                  <div className="font-display text-lg font-bold text-brand-700 dark:text-brand-300">
                    {paidCount}
                  </div>
                </div>
                <div className="rounded-xl bg-accent-50/70 px-3 py-2 dark:bg-accent-950/30">
                  <div className="text-slate-500 dark:text-slate-400">Pending</div>
                  <div className="font-display text-lg font-bold text-accent-700 dark:text-accent-300">
                    {generatedCount}
                  </div>
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}


