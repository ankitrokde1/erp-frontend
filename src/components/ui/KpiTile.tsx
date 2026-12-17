import type React from 'react';
import { SkeletonBlock } from './Skeleton';

export type KpiTone = 'brand' | 'accent' | 'emerald' | 'amber' | 'rose' | 'slate';

const TONE_ICON_STYLES: Record<KpiTone, string> = {
  brand: 'bg-brand-50 text-brand-700 dark:bg-brand-900/50 dark:text-brand-300',
  accent: 'bg-accent-50 text-accent-700 dark:bg-accent-900/50 dark:text-accent-300',
  emerald: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  amber: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  rose: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  slate: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

interface KpiTileProps {
  label: string;
  value: string | number;
  sub?: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: KpiTone;
  loading?: boolean;
}

export function KpiTile({
  label,
  value,
  sub,
  icon: Icon,
  tone = 'brand',
  loading = false,
}: KpiTileProps) {
  if (loading) {
    return (
      <div className="surface-card p-4">
        <div className="flex items-center justify-between gap-2">
          <SkeletonBlock className="h-3 w-24" />
          <SkeletonBlock className="h-8 w-8 rounded-xl" />
        </div>
        <SkeletonBlock className="mt-3 h-7 w-20" />
        <SkeletonBlock className="mt-2 h-3 w-28" />
      </div>
    );
  }

  return (
    <div className="surface-card flex flex-col justify-between p-4">
      <div className="flex items-start justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {label}
        </span>
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${TONE_ICON_STYLES[tone]}`}
        >
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <div className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
        {value}
      </div>
      {sub && (
        <div className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">{sub}</div>
      )}
    </div>
  );
}
