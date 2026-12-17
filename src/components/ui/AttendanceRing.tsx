import { motion, useReducedMotion } from 'framer-motion';
import { SkeletonBlock } from './Skeleton';

export interface AttendanceRingSegment {
  key: string;
  label: string;
  value: number;
  color: string;
}

interface AttendanceRingProps {
  segments: AttendanceRingSegment[];
  total: number;
  centerValue: string | number;
  centerLabel: string;
  loading?: boolean;
  size?: number;
}

export function AttendanceRing({
  segments,
  total,
  centerValue,
  centerLabel,
  loading = false,
  size = 152,
}: AttendanceRingProps) {
  const prefersReduced = useReducedMotion();

  if (loading) {
    return (
      <div className="flex flex-col items-center gap-4 sm:flex-row">
        <SkeletonBlock className="h-36 w-36 shrink-0 rounded-full" />
        <div className="w-full space-y-2">
          <SkeletonBlock className="h-4 w-36" />
          <SkeletonBlock className="h-4 w-32" />
          <SkeletonBlock className="h-4 w-40" />
          <SkeletonBlock className="h-4 w-28" />
        </div>
      </div>
    );
  }

  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const safeTotal = total > 0 ? total : segments.reduce((sum, s) => sum + s.value, 0);

  const nonZeroSegments = segments.filter((s) => s.value > 0);
  const arcs = nonZeroSegments.reduce<{
    offset: number;
    items: (AttendanceRingSegment & { length: number; dashOffset: number })[];
  }>(
    (acc, seg) => {
      const fraction = safeTotal > 0 ? seg.value / safeTotal : 0;
      const length = fraction * circumference;
      acc.items.push({
        ...seg,
        length,
        dashOffset: -acc.offset,
      });
      acc.offset += length;
      return acc;
    },
    { offset: 0, items: [] },
  ).items;

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
      <div
        className="relative flex shrink-0 items-center justify-center"
        style={{ width: size, height: size }}
      >
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90"
          role="img"
          aria-label={`Attendance breakdown for ${safeTotal} employees`}
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            className="text-slate-200 dark:text-slate-800"
          />
          {arcs.map((arc) => (
            <motion.circle
              key={arc.key}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={arc.color}
              strokeWidth={strokeWidth}
              strokeLinecap="butt"
              strokeDasharray={`${arc.length} ${circumference}`}
              initial={
                prefersReduced
                  ? { strokeDashoffset: arc.dashOffset }
                  : { strokeDasharray: `0 ${circumference}`, strokeDashoffset: arc.dashOffset }
              }
              animate={{
                strokeDasharray: `${arc.length} ${circumference}`,
                strokeDashoffset: arc.dashOffset,
              }}
              transition={{ duration: prefersReduced ? 0 : 0.28, ease: 'easeOut' }}
            />
          ))}
        </svg>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {centerValue}
          </span>
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {centerLabel}
          </span>
        </div>
      </div>

      <ul className="grid w-full grid-cols-2 gap-x-4 gap-y-2 text-xs sm:min-w-[200px] sm:grid-cols-1">
        {segments.map((seg) => {
          const pct = safeTotal > 0 ? Math.round((seg.value / safeTotal) * 100) : 0;
          return (
            <li key={seg.key} className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-300">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: seg.color }}
                />
                {seg.label}
              </span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white">
                {seg.value}{' '}
                <span className="font-normal text-slate-500 dark:text-slate-400">({pct}%)</span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
