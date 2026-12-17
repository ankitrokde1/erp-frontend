import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { SkeletonBlock } from './Skeleton';

export interface DonutSlice {
  name: string;
  value: number;
  color: string;
}

interface DonutChartProps {
  title: string;
  subtitle?: string;
  data: DonutSlice[];
  centerValue: string | number;
  centerLabel?: string;
  loading?: boolean;
  emptyMessage?: string;
}

export function DonutChart({
  title,
  subtitle,
  data,
  centerValue,
  centerLabel = 'Total',
  loading = false,
  emptyMessage = 'No records to display.',
}: DonutChartProps) {
  const nonZero = data.filter((d) => d.value > 0);
  const tooltipStyle = {
    backgroundColor: '#ffffff',
    borderColor: '#e2e8f0',
    borderRadius: '0.5rem',
    color: '#0f172a',
    fontSize: '12px',
  };

  if (loading) {
    return (
      <div className="surface-card p-5">
        <SkeletonBlock className="h-4 w-32" />
        <SkeletonBlock className="mt-1.5 h-3 w-44" />
        <div className="mt-6 flex flex-col items-center gap-4 sm:flex-row">
          <SkeletonBlock className="h-44 w-44 rounded-full" />
          <div className="w-full flex-1 space-y-2">
            <SkeletonBlock className="h-4 w-full" />
            <SkeletonBlock className="h-4 w-5/6" />
            <SkeletonBlock className="h-4 w-4/6" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <section className="surface-card flex flex-col justify-between p-5">
      <div>
        <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">{title}</h3>
        {subtitle && (
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
        )}
      </div>

      {nonZero.length === 0 ? (
        <div className="flex h-48 items-center justify-center text-xs text-slate-500 dark:text-slate-400">
          {emptyMessage}
        </div>
      ) : (
        <div className="mt-4 grid items-center gap-4 sm:grid-cols-[190px_1fr]">
          <div className="relative mx-auto h-44 w-44">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={nonZero}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={76}
                  paddingAngle={2}
                  strokeWidth={0}
                >
                  {nonZero.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                {centerValue}
              </span>
              <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {centerLabel}
              </span>
            </div>
          </div>

          <ul className="space-y-2 text-xs">
            {data.map((item) => (
              <li key={item.name} className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-2 text-slate-700 dark:text-slate-200">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-sm"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="truncate">{item.name}</span>
                </span>
                <span className="font-mono font-semibold text-slate-900 dark:text-white">
                  {item.value}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
