import { ChevronLeft, ChevronRight } from 'lucide-react';
import { MONTH_NAMES } from '../../constants/enums';
import { getLocalTodayIso } from '../../utils/date';

export interface CalendarEventBadge {
  id: string | number;
  label: string;
  tone?: 'brand' | 'accent' | 'emerald' | 'amber' | 'rose' | 'slate';
}

interface MonthCalendarProps {
  year: number;
  month: number; // 0-indexed (0 = Jan, 11 = Dec)
  onMonthChange: (nextYear: number, nextMonth: number) => void;
  eventsByDate: Record<string, CalendarEventBadge[]>;
  selectedDate?: string;
  onSelectDate?: (isoDate: string) => void;
  compact?: boolean;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const TONE_DOT: Record<NonNullable<CalendarEventBadge['tone']>, string> = {
  brand: 'bg-brand-600 dark:bg-brand-400',
  accent: 'bg-accent-600 dark:bg-accent-400',
  emerald: 'bg-emerald-600 dark:bg-emerald-400',
  amber: 'bg-amber-500 dark:bg-amber-400',
  rose: 'bg-rose-600 dark:bg-rose-400',
  slate: 'bg-slate-500 dark:bg-slate-400',
};

const TONE_CHIP: Record<NonNullable<CalendarEventBadge['tone']>, string> = {
  brand: 'bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-200',
  accent: 'bg-accent-50 text-accent-700 dark:bg-accent-900/40 dark:text-accent-200',
  emerald: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  amber: 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  rose: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  slate: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function MonthCalendar({
  year,
  month,
  onMonthChange,
  eventsByDate,
  selectedDate,
  onSelectDate,
  compact = false,
}: MonthCalendarProps) {
  const todayIso = getLocalTodayIso();
  const firstDayOffset = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const handlePrev = () => {
    if (month === 0) onMonthChange(year - 1, 11);
    else onMonthChange(year, month - 1);
  };

  const handleNext = () => {
    if (month === 11) onMonthChange(year + 1, 0);
    else onMonthChange(year, month + 1);
  };

  const cells: (number | null)[] = [
    ...Array.from({ length: firstDayOffset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  return (
    <div>
      {/* Header Navigation */}
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="font-display text-sm font-bold text-slate-900 dark:text-white">
          {MONTH_NAMES[month]} {year}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous month"
            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next month"
            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Weekday Labels */}
      <div className="mb-1 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
        {WEEKDAYS.map((day) => (
          <div key={day} className="py-1">
            {compact ? day.slice(0, 2) : day}
          </div>
        ))}
      </div>

      {/* Day Grid */}
      <div className="grid grid-cols-7 gap-1">
        {cells.map((dayNum, idx) => {
          if (dayNum === null) {
            return <div key={`empty-${idx}`} className={compact ? 'h-9' : 'min-h-[76px]'} />;
          }

          const iso = `${year}-${pad2(month + 1)}-${pad2(dayNum)}`;
          const dayEvents = eventsByDate[iso] || [];
          const isToday = iso === todayIso;
          const isSelected = iso === selectedDate;
          const hasEvents = dayEvents.length > 0;

          if (compact) {
            return (
              <button
                key={iso}
                type="button"
                onClick={() => onSelectDate?.(iso)}
                title={dayEvents.map((e) => e.label).join(' • ') || iso}
                className={`relative flex h-9 flex-col items-center justify-center rounded-xl text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                  isSelected
                    ? 'bg-brand-600 font-bold text-[var(--brand-on-primary)] shadow-sm'
                    : isToday
                      ? 'border border-brand-500 bg-brand-50 font-bold text-brand-700 dark:bg-brand-900/40 dark:text-brand-200'
                      : hasEvents
                        ? 'bg-accent-50 font-semibold text-accent-700 hover:bg-accent-100 dark:bg-accent-950/50 dark:text-accent-300'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <span>{dayNum}</span>
                {hasEvents && (
                  <span className="mt-0.5 flex gap-0.5">
                    {dayEvents.slice(0, 3).map((ev) => (
                      <span
                        key={ev.id}
                        className={`h-1 w-1 rounded-full ${
                          isSelected ? 'bg-white' : TONE_DOT[ev.tone ?? 'accent']
                        }`}
                      />
                    ))}
                  </span>
                )}
              </button>
            );
          }

          return (
            <button
              key={iso}
              type="button"
              onClick={() => onSelectDate?.(iso)}
              className={`flex min-h-[82px] flex-col items-stretch rounded-xl border p-2 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                isSelected
                  ? 'border-brand-600 bg-brand-50/70 ring-1 ring-brand-500 dark:border-brand-400 dark:bg-brand-900/30'
                  : isToday
                    ? 'border-brand-400 bg-brand-50/40 dark:border-brand-600 dark:bg-brand-950/30'
                    : 'border-slate-200/80 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/70 dark:hover:border-slate-700'
              }`}
            >
              <span
                className={`mb-1 inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${
                  isToday
                    ? 'bg-brand-600 text-[var(--brand-on-primary)]'
                    : 'text-slate-700 dark:text-slate-200'
                }`}
              >
                {dayNum}
              </span>
              <div className="space-y-1 overflow-hidden">
                {dayEvents.slice(0, 2).map((ev) => (
                  <div
                    key={ev.id}
                    title={ev.label}
                    className={`truncate rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                      TONE_CHIP[ev.tone ?? 'brand']
                    }`}
                  >
                    {ev.label}
                  </div>
                ))}
                {dayEvents.length > 2 && (
                  <div className="text-[10px] font-medium text-slate-400">
                    +{dayEvents.length - 2} more
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
