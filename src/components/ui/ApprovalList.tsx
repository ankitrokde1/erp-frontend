import type React from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { Badge } from './Badge';
import { Button } from './Button';
import { EmptyState } from './EmptyState';
import { ErrorAlert } from './ErrorAlert';
import { SkeletonBlock } from './Skeleton';

export interface ApprovalAction {
  label: string;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  icon?: React.ComponentType<{ className?: string }>;
  disabled?: boolean;
  onClick: () => void;
}

export interface ApprovalItem {
  id: string | number;
  title: string;
  subtitle?: string;
  description?: string;
  meta?: string;
  badge?: {
    value: string;
    label?: string;
  };
  secondaryBadge?: {
    value: string;
    label?: string;
  };
  disabledNote?: string;
  actions: ApprovalAction[];
}

export interface ApprovalTab {
  key: string;
  label: string;
  count?: number | string;
}

interface ApprovalListProps {
  title: string;
  subtitle?: string;
  tabs: ApprovalTab[];
  activeTab: string;
  onTabChange: (key: string) => void;
  items: ApprovalItem[];
  loading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  emptyMessage?: string;
  note?: string;
  viewAllTo?: string;
  viewAllLabel?: string;
}

export function ApprovalList({
  title,
  subtitle,
  tabs,
  activeTab,
  onTabChange,
  items,
  loading = false,
  error,
  onRetry,
  emptyMessage = 'All caught up — no pending items.',
  note,
  viewAllTo,
  viewAllLabel = 'Open full queue',
}: ApprovalListProps) {
  const prefersReduced = useReducedMotion();

  return (
    <section className="surface-card overflow-hidden">
      {/* Header + View All */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
          )}
        </div>
        {viewAllTo && (
          <Link
            to={viewAllTo}
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-300"
          >
            {viewAllLabel}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>

      {/* Animated Tab Strip */}
      <div
        role="tablist"
        aria-label={title}
        className="flex flex-wrap gap-1.5 border-b border-slate-100 bg-slate-50/70 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900/60"
      >
        {tabs.map((tab) => {
          const isActive = tab.key === activeTab;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onTabChange(tab.key)}
              className={`relative inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                isActive
                  ? 'text-[var(--brand-on-primary)]'
                  : 'text-slate-600 hover:bg-white hover:text-slate-900'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="approval-tab-pill"
                  transition={{ duration: prefersReduced ? 0 : 0.2, ease: 'easeOut' }}
                  className="absolute inset-0 rounded-full bg-brand-600 shadow-sm"
                />
              )}
              <span className="relative z-10">{tab.label}</span>
              {tab.count !== undefined && (
                <span
                  className={`relative z-10 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    isActive
                      ? 'bg-black/15 text-[var(--brand-on-primary)]'
                      : 'bg-accent-100 text-accent-700'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {note && (
        <div className="border-b border-amber-200/70 bg-amber-50/80 px-5 py-2 text-[11px] font-medium text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
          {note}
        </div>
      )}

      {/* Body with Tab Switch & Row Enter/Exit Motion */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={prefersReduced ? false : { opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReduced ? undefined : { opacity: 0, y: -4 }}
          transition={{ duration: prefersReduced ? 0 : 0.16, ease: 'easeOut' }}
        >
          {error ? (
            <div className="p-4">
              <ErrorAlert error={error} title="Unable to load queue" onRetry={onRetry} />
            </div>
          ) : loading ? (
            <div className="divide-y divide-slate-100 p-4 dark:divide-slate-800">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="flex items-center justify-between gap-4 py-3">
                  <div className="space-y-2">
                    <SkeletonBlock className="h-4 w-48" />
                    <SkeletonBlock className="h-3 w-72" />
                  </div>
                  <div className="flex gap-2">
                    <SkeletonBlock className="h-8 w-20 rounded-lg" />
                    <SkeletonBlock className="h-8 w-20 rounded-lg" />
                  </div>
                </div>
              ))}
            </div>
          ) : items.length === 0 ? (
            <EmptyState message={emptyMessage} />
          ) : (
            <ul className="table-divide">
              <AnimatePresence initial={false}>
                {items.map((item) => (
                  <motion.li
                    key={item.id}
                    layout={!prefersReduced}
                    initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReduced ? undefined : { opacity: 0, height: 0 }}
                    transition={{ duration: prefersReduced ? 0 : 0.18 }}
                    className="flex flex-col justify-between gap-3 px-5 py-4 transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {item.title}
                        </span>
                        {item.badge && (
                          <Badge value={item.badge.value} label={item.badge.label} />
                        )}
                        {item.secondaryBadge && (
                          <Badge
                            value={item.secondaryBadge.value}
                            label={item.secondaryBadge.label}
                          />
                        )}
                      </div>
                      {item.subtitle && (
                        <div className="text-xs font-medium text-slate-600 dark:text-slate-300">
                          {item.subtitle}
                        </div>
                      )}
                      {item.description && (
                        <p className="line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                          {item.description}
                        </p>
                      )}
                      {item.meta && (
                        <div className="text-[11px] text-slate-400 dark:text-slate-500">
                          {item.meta}
                        </div>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {item.disabledNote ? (
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                          {item.disabledNote}
                        </span>
                      ) : (
                        item.actions.map((action) => {
                          const Icon = action.icon;
                          return (
                            <Button
                              key={action.label}
                              size="sm"
                              variant={action.variant ?? 'secondary'}
                              disabled={action.disabled}
                              onClick={action.onClick}
                            >
                              {Icon && <Icon className="h-3.5 w-3.5" />}
                              {action.label}
                            </Button>
                          );
                        })
                      )}
                    </div>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </motion.div>
      </AnimatePresence>
    </section>
  );
}
