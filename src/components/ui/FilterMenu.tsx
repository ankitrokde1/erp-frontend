import { useEffect, useRef, useState } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import { Button } from './Button';

export interface FilterOption {
  value: string;
  label: string;
}

export interface FilterFieldConfig {
  key: string;
  label: string;
  options: FilterOption[];
  pageOnly?: boolean;
}

interface FilterMenuProps {
  fields: FilterFieldConfig[];
  values: Record<string, string>;
  onApply: (nextValues: Record<string, string>) => void;
  align?: 'left' | 'right';
}

export function FilterMenu({ fields, values, onApply, align = 'right' }: FilterMenuProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>(values);
  const [pickerKey, setPickerKey] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setPickerKey('');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  const activeEntries = fields
    .map((f) => {
      const val = values[f.key];
      if (!val) return null;
      const optLabel = f.options.find((o) => o.value === val)?.label || val;
      return {
        key: f.key,
        fieldLabel: f.label,
        valueLabel: optLabel,
        pageOnly: Boolean(f.pageOnly),
      };
    })
    .filter(
      (x): x is { key: string; fieldLabel: string; valueLabel: string; pageOnly: boolean } =>
        x !== null,
    );

  const draftEntries = fields.filter((f) => Boolean(draft[f.key]));
  const availableToAdd = fields.filter((f) => !draft[f.key]);
  const pickerField = availableToAdd.find((f) => f.key === pickerKey) || null;

  const handleApply = () => {
    const cleaned: Record<string, string> = {};
    for (const f of fields) {
      if (draft[f.key]) cleaned[f.key] = draft[f.key];
    }
    onApply(cleaned);
    setPickerKey('');
    setOpen(false);
  };

  const handleClearAll = () => {
    setDraft({});
    setPickerKey('');
    onApply({});
    setOpen(false);
  };

  const removeActive = (key: string) => {
    const next = { ...values };
    delete next[key];
    onApply(next);
  };

  return (
    <div ref={containerRef} className="flex flex-wrap items-center gap-2">
      <div className="relative">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => {
            if (!open) {
              setDraft(values);
              setPickerKey('');
            }
            setOpen((prev) => !prev);
          }}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
            activeEntries.length > 0 || open
              ? 'border-brand-300 bg-brand-50 text-brand-700 dark:border-brand-700 dark:bg-brand-900/40 dark:text-brand-300'
              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
          }`}
        >
          <SlidersHorizontal className="h-4 w-4" />
          <span>Filters</span>
          {activeEntries.length > 0 && (
            <span className="ml-0.5 rounded-full bg-brand-600 px-1.5 py-0.5 text-[11px] font-bold leading-none text-[var(--brand-on-primary)]">
              {activeEntries.length}
            </span>
          )}
        </button>

        {open && (
          <div
            className={`absolute top-full z-30 mt-2 w-80 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-700 dark:bg-slate-900 sm:w-96 ${
              align === 'right' ? 'right-0' : 'left-0'
            }`}
          >
            <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
              <span className="text-sm font-bold text-slate-900 dark:text-white">Filter Menu</span>
              {(draftEntries.length > 0 || activeEntries.length > 0) && (
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="text-xs font-semibold text-rose-600 hover:text-rose-700 dark:text-rose-400"
                >
                  Reset all
                </button>
              )}
            </div>

            <div className="space-y-3">
              {draftEntries.map((f) => (
                <div key={f.key} className="flex items-center gap-2">
                  <div className="w-28 shrink-0">
                    <span
                      className="block truncate text-xs font-semibold text-slate-700 dark:text-slate-200"
                      title={f.label}
                    >
                      {f.label}
                    </span>
                    {f.pageOnly && (
                      <span className="block text-[10px] font-medium text-amber-700 dark:text-amber-400">
                        this page only
                      </span>
                    )}
                  </div>
                  <select
                    value={draft[f.key] || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraft((prev) => {
                        const next = { ...prev };
                        if (val) next[f.key] = val;
                        else delete next[f.key];
                        return next;
                      });
                    }}
                    className="input-field flex-1 py-1.5 text-xs"
                  >
                    {f.options.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    aria-label={`Remove ${f.label}`}
                    onClick={() =>
                      setDraft((prev) => {
                        const next = { ...prev };
                        delete next[f.key];
                        return next;
                      })
                    }
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-rose-600 dark:hover:bg-slate-800"
                    title={`Remove ${f.label}`}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}

              {availableToAdd.length > 0 && (
                <div className="space-y-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-2.5 dark:border-slate-700 dark:bg-slate-800/50">
                  <select
                    value={pickerKey}
                    onChange={(e) => setPickerKey(e.target.value)}
                    className="input-field py-1.5 text-xs"
                  >
                    <option value="">
                      {draftEntries.length > 0 ? '+ Add another filter...' : 'Select filter field...'}
                    </option>
                    {availableToAdd.map((f) => (
                      <option key={f.key} value={f.key}>
                        {f.label}
                        {f.pageOnly ? ' (this page only)' : ''}
                      </option>
                    ))}
                  </select>

                  {pickerField && (
                    <select
                      value=""
                      onChange={(e) => {
                        const val = e.target.value;
                        if (!val) return;
                        setDraft((prev) => ({ ...prev, [pickerField.key]: val }));
                        setPickerKey('');
                      }}
                      className="input-field py-1.5 text-xs"
                    >
                      <option value="">Choose {pickerField.label.toLowerCase()}...</option>
                      {pickerField.options.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}
            </div>

            <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setPickerKey('');
                  setOpen(false);
                }}
              >
                Cancel
              </Button>
              <Button type="button" size="sm" onClick={handleApply}>
                Apply Filters
              </Button>
            </div>
          </div>
        )}
      </div>

      {activeEntries.map((entry) => (
        <span
          key={entry.key}
          className="inline-flex items-center gap-1 rounded-full border border-brand-200 bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700 dark:border-brand-700 dark:bg-brand-900/40 dark:text-brand-300"
        >
          <span className="opacity-80">{entry.fieldLabel}:</span>
          <span className="font-semibold">{entry.valueLabel}</span>
          {entry.pageOnly && (
            <span className="rounded bg-amber-100 px-1 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
              this page only
            </span>
          )}
          <button
            type="button"
            aria-label={`Remove ${entry.fieldLabel} filter`}
            onClick={() => removeActive(entry.key)}
            className="ml-0.5 rounded-full p-0.5 opacity-75 hover:opacity-100"
            title={`Remove ${entry.fieldLabel} filter`}
          >
            <X className="h-3 w-3" />
          </button>
        </span>
      ))}

      {activeEntries.length > 1 && (
        <button
          type="button"
          onClick={handleClearAll}
          className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
        >
          Clear all
        </button>
      )}
    </div>
  );
}
