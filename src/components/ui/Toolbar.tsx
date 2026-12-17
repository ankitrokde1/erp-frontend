import React from 'react';
import { Search, X } from 'lucide-react';

interface ToolbarProps {
  search: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  searchPageOnlyNote?: boolean;
  rightSlot?: React.ReactNode;
}

export function Toolbar({
  search,
  onSearchChange,
  searchPlaceholder = 'Search...',
  searchPageOnlyNote = false,
  rightSlot,
}: ToolbarProps) {
  return (
    <div className="surface-card flex flex-wrap items-center justify-between gap-3 p-3">
      <div className="flex w-full flex-col gap-1 sm:w-auto sm:flex-row sm:items-center sm:gap-2">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            aria-label={searchPlaceholder}
            placeholder={searchPlaceholder}
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            className="input-field h-9 pl-10 pr-9"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        {searchPageOnlyNote && search.trim() !== '' && (
          <span className="text-[11px] font-medium text-amber-700">
            Search applies to this page only
          </span>
        )}
      </div>
      {rightSlot && <div className="flex flex-wrap items-center gap-2">{rightSlot}</div>}
    </div>
  );
}
