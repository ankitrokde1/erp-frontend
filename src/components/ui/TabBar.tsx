import React from 'react';

export interface TabItem<T extends string = string> {
  key: T;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  visible?: boolean;
  badge?: string | number;
}

interface TabBarProps<T extends string = string> {
  tabs: TabItem<T>[];
  activeTab: T;
  onChange: (key: T) => void;
  rightSlot?: React.ReactNode;
}

export function TabBar<T extends string = string>({
  tabs,
  activeTab,
  onChange,
  rightSlot,
}: TabBarProps<T>) {
  const visibleTabs = tabs.filter((t) => t.visible !== false);
  if (visibleTabs.length === 0 && !rightSlot) return null;

  return (
    <div className="surface-card flex flex-wrap items-center justify-between gap-3 p-3">
      <div className="flex flex-wrap gap-2" role="tablist">
        {visibleTabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(t.key)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                active
                  ? 'bg-brand-600 text-[var(--brand-on-primary)] shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {Icon && <Icon className="h-4 w-4 shrink-0" />}
              <span>{t.label}</span>
              {t.badge !== undefined && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold leading-none ${
                    active
                      ? 'bg-black/15 text-[var(--brand-on-primary)]'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {rightSlot && <div className="flex flex-wrap items-center gap-2">{rightSlot}</div>}
    </div>
  );
}
