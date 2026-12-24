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
import type { PayrollCostBreakdownItem } from '../../types/erp';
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
  byBranch?: PayrollCostBreakdownItem[];
  byDepartment?: PayrollCostBreakdownItem[];
}

export default function PayrollCharts({
  trendData,
  trendLoading,
  generatedCount,
  paidCount,
  monthLabel,
  byBranch = [],
  byDepartment = [],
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

  const maxBranchNet = Math.max(1, ...byBranch.map((b) => b.totalNetSalary));
  const maxDeptNet = Math.max(1, ...byDepartment.map((d) => d.totalNetSalary));

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-12">
        {/* 6-Month Payroll Cost Trend */}
        <div className="lg:col-span-8">
          {trendLoading ? (
            <SkeletonChart />
          ) : (
            <section className="surface-card p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-bold text-slate-900">
                    Payroll Cost Trend (Last 6 Months)
                  </h3>
                  <p className="text-xs text-slate-500">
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

        {/* Status Overview */}
        <section className="surface-card flex flex-col justify-between p-5 lg:col-span-4">
          <div>
            <h3 className="font-display text-sm font-bold text-slate-900">
              Payroll Status Overview
            </h3>
            <p className="text-xs text-slate-500">
              Generated vs Paid slips for {monthLabel}
            </p>
          </div>

          {statusData.length === 0 ? (
            <div className="flex flex-1 items-center justify-center py-10 text-xs text-slate-500">
              No slips for {monthLabel}.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="48%"
                    innerRadius={48}
                    outerRadius={76}
                    paddingAngle={3}
                  >
                    {statusData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {/* Branch-wise & Department-wise Payroll Cost Breakdown */}
      {(byBranch.length > 0 || byDepartment.length > 0) && (
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="surface-card p-5">
            <h3 className="font-display text-sm font-bold text-slate-900">
              Branch-Wise Payroll Cost ({monthLabel})
            </h3>
            <p className="mb-3 text-xs text-slate-500">Net payout &amp; headcount per location</p>
            {byBranch.length === 0 ? (
              <p className="text-xs text-slate-500">No branch breakdown recorded for this period.</p>
            ) : (
              <div className="space-y-3">
                {byBranch.map((b) => (
                  <div key={b.name} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-800">
                        {b.name}{' '}
                        <span className="font-normal text-slate-500">({b.employeeCount})</span>
                      </span>
                      <span className="font-mono font-bold text-slate-900">
                        {formatCurrency(b.totalNetSalary)}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-brand-600"
                        style={{ width: `${Math.round((b.totalNetSalary / maxBranchNet) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="surface-card p-5">
            <h3 className="font-display text-sm font-bold text-slate-900">
              Department-Wise Payroll Cost ({monthLabel})
            </h3>
            <p className="mb-3 text-xs text-slate-500">Net payout &amp; headcount per department</p>
            {byDepartment.length === 0 ? (
              <p className="text-xs text-slate-500">No department breakdown recorded.</p>
            ) : (
              <div className="space-y-3">
                {byDepartment.map((d) => (
                  <div key={d.name} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-800">
                        {d.name}{' '}
                        <span className="font-normal text-slate-500">({d.employeeCount})</span>
                      </span>
                      <span className="font-mono font-bold text-slate-900">
                        {formatCurrency(d.totalNetSalary)}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-emerald-600"
                        style={{ width: `${Math.round((d.totalNetSalary / maxDeptNet) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
