export function SkeletonBlock({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-lg bg-slate-200/80 dark:bg-slate-800 ${className}`}
    />
  );
}

export function SkeletonKpiGrid({ count = 4, columns = 4 }: { count?: number; columns?: 3 | 4 }) {
  const gridCols = columns === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-4';
  return (
    <div
      aria-busy="true"
      aria-label="Loading metrics"
      className={`grid gap-4 sm:grid-cols-2 ${gridCols}`}
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="surface-card p-5">
          <div className="flex items-center justify-between">
            <SkeletonBlock className="h-3.5 w-28" />
            <SkeletonBlock className="h-8 w-8 rounded-xl" />
          </div>
          <SkeletonBlock className="mt-4 h-7 w-20" />
          <SkeletonBlock className="mt-2 h-3 w-32" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonChart({ heightClass = 'h-64' }: { heightClass?: string }) {
  return (
    <div aria-busy="true" aria-label="Loading chart" className="surface-card p-5">
      <div className="flex items-center justify-between">
        <SkeletonBlock className="h-4 w-44" />
        <SkeletonBlock className="h-4 w-20" />
      </div>
      <SkeletonBlock className={`mt-4 w-full rounded-xl ${heightClass}`} />
    </div>
  );
}

export function SkeletonTable({ rows = 5, columns = 5 }: { rows?: number; columns?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading table" className="surface-card overflow-hidden">
      <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900/80">
        <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
          {Array.from({ length: columns }).map((_, c) => (
            <SkeletonBlock key={c} className="h-3 w-20" />
          ))}
        </div>
      </div>
      <div className="divide-y divide-slate-100 dark:divide-slate-800">
        {Array.from({ length: rows }).map((_, r) => (
          <div
            key={r}
            className="grid gap-4 px-4 py-3.5"
            style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: columns }).map((__, c) => (
              <SkeletonBlock key={c} className="h-4 w-full max-w-[140px]" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
