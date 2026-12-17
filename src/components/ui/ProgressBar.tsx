export type ProgressTone = 'brand' | 'accent' | 'emerald' | 'amber' | 'rose' | 'slate';

const FILL_CLASSES: Record<ProgressTone, string> = {
  brand: 'bg-brand-600 dark:bg-brand-500',
  accent: 'bg-accent-600 dark:bg-accent-500',
  emerald: 'bg-emerald-600 dark:bg-emerald-500',
  amber: 'bg-amber-500 dark:bg-amber-400',
  rose: 'bg-rose-600 dark:bg-rose-500',
  slate: 'bg-slate-500 dark:bg-slate-400',
};

interface ProgressBarProps {
  value: number;
  max?: number;
  tone?: ProgressTone;
  size?: 'xs' | 'sm' | 'md';
  label?: string;
  showPercent?: boolean;
  className?: string;
}

export function ProgressBar({
  value,
  max = 100,
  tone = 'brand',
  size = 'sm',
  label,
  showPercent = false,
  className = '',
}: ProgressBarProps) {
  const safeMax = max > 0 ? max : 100;
  const pct = Math.min(100, Math.max(0, Math.round((value / safeMax) * 100)));
  const heightCls = size === 'xs' ? 'h-1' : size === 'md' ? 'h-2.5' : 'h-1.5';

  return (
    <div className={className}>
      {(label || showPercent) && (
        <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
          {label ? (
            <span className="truncate font-medium text-slate-600 dark:text-slate-300">{label}</span>
          ) : (
            <span />
          )}
          {showPercent && (
            <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
              {pct}%
            </span>
          )}
        </div>
      )}
      <div
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label || `Progress ${pct}%`}
        className={`w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800 ${heightCls}`}
      >
        <div
          className={`h-full rounded-full transition-all duration-300 ${FILL_CLASSES[tone]}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
