import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, List, Plus, Trash2 } from 'lucide-react';
import { hrApi, type HolidayPayload } from '../../api/hr.api';
import { HOLIDAY_TYPES } from '../../constants/enums';
import { useAuth } from '../../context/authContextValue';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { FilterMenu } from '../../components/ui/FilterMenu';
import { FormField } from '../../components/ui/FormField';
import { Modal } from '../../components/ui/Modal';
import { type CalendarEventBadge, MonthCalendar } from '../../components/ui/MonthCalendar';
import { PageHeader } from '../../components/ui/PageHeader';
import { SkeletonBlock, SkeletonTable } from '../../components/ui/Skeleton';
import { useToast } from '../../context/toastContextValue';
import { Toolbar } from '../../components/ui/Toolbar';
import type { HolidayResponse, HolidayType } from '../../types/erp';
import { getLocalTodayIso } from '../../utils/date';
import { formatDate, parseApiError } from '../../utils/format';

export function HolidaysPage() {
  const { hasPermission, activeRole } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const canManage = hasPermission('HR_MANAGE');

  const today = new Date();
  const currentYear = today.getFullYear();
  const [viewMode, setViewMode] = useState<'calendar' | 'table'>(() =>
    activeRole === 'ROLE_HR' ? 'calendar' : 'table',
  );
  const [yearFilter, setYearFilter] = useState<string>(String(currentYear));
  const [calYear, setCalYear] = useState<number>(currentYear);
  const [calMonth, setCalMonth] = useState<number>(today.getMonth());
  const [selectedDate, setSelectedDate] = useState<string>(getLocalTodayIso());
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(
    () => canManage && searchParams.get('action') === 'add',
  );
  const [deleteTarget, setDeleteTarget] = useState<HolidayResponse | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const closeModal = () => {
    setModalOpen(false);
    if (searchParams.has('action')) setSearchParams({}, { replace: true });
  };
  const [form, setForm] = useState<HolidayPayload>({
    holidayDate: '',
    name: '',
    holidayType: 'PUBLIC',
    description: '',
  });

  const holidaysQuery = useQuery({
    queryKey: ['hr', 'holidays', yearFilter],
    queryFn: () => hrApi.listHolidays(yearFilter ? Number(yearFilter) : undefined),
  });

  const createMutation = useMutation({
    mutationFn: hrApi.createHoliday,
    onSuccess: () => {
      showToast('Holiday added', 'success');
      qc.invalidateQueries({ queryKey: ['hr', 'holidays'] });
      setFieldErrors({});
      closeModal();
    },
    onError: (err) => {
      const parsed = parseApiError(err);
      if (parsed.fieldErrors) setFieldErrors(parsed.fieldErrors);
      showToast(parsed.message, 'error');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: hrApi.deleteHoliday,
    onSuccess: () => {
      showToast('Holiday deleted', 'success');
      qc.invalidateQueries({ queryKey: ['hr', 'holidays'] });
      setDeleteTarget(null);
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const filtered = (holidaysQuery.data || []).filter((h) => {
    if (typeFilter && h.holidayType !== typeFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      if (!`${h.name} ${h.description || ''}`.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const eventsByDate: Record<string, CalendarEventBadge[]> = {};
  for (const h of filtered) {
    if (!eventsByDate[h.holidayDate]) eventsByDate[h.holidayDate] = [];
    eventsByDate[h.holidayDate].push({
      id: h.id,
      label: h.name,
      tone: h.holidayType === 'PUBLIC' ? 'accent' : h.holidayType === 'COMPANY' ? 'brand' : 'amber',
    });
  }

  const selectedDayHolidays = filtered.filter((h) => h.holidayDate === selectedDate);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Holiday Calendar"
        subtitle="Official company and national holidays for the calendar year."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Holiday view mode"
              className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5 shadow-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <button
                type="button"
                onClick={() => setViewMode('calendar')}
                aria-label="Month calendar view"
                aria-pressed={viewMode === 'calendar'}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                  viewMode === 'calendar'
                    ? 'bg-brand-600 text-[var(--brand-on-primary)] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <CalendarDays className="h-3.5 w-3.5" />
                Calendar
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-label="List table view"
                aria-pressed={viewMode === 'table'}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                  viewMode === 'table'
                    ? 'bg-brand-600 text-[var(--brand-on-primary)] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                List
              </button>
            </div>
            {canManage && (
              <Button
                onClick={() => {
                  setFieldErrors({});
                  setForm({ holidayDate: '', name: '', holidayType: 'PUBLIC', description: '' });
                  setModalOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Add Holiday
              </Button>
            )}
          </div>
        }
      />

      <Toolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search holiday name or description..."
        rightSlot={
          <FilterMenu
            fields={[
              {
                key: 'year',
                label: 'Year',
                options: [currentYear - 1, currentYear, currentYear + 1].map((y) => ({
                  value: String(y),
                  label: String(y),
                })),
              },
              {
                key: 'holidayType',
                label: 'Type',
                options: HOLIDAY_TYPES.map((t) => ({ value: t, label: t })),
              },
            ]}
            values={{
              ...(yearFilter ? { year: yearFilter } : {}),
              ...(typeFilter ? { holidayType: typeFilter } : {}),
            }}
            onApply={(next) => {
              const nextYear = next.year || '';
              setYearFilter(nextYear);
              if (nextYear) setCalYear(Number(nextYear));
              setTypeFilter(next.holidayType || '');
            }}
          />
        }
      />

      {holidaysQuery.isError ? (
        <ErrorAlert
          error={holidaysQuery.error}
          title="Failed to load holidays"
          onRetry={() => holidaysQuery.refetch()}
        />
      ) : viewMode === 'calendar' ? (
        holidaysQuery.isLoading ? (
          <div className="surface-card p-6">
            <SkeletonBlock className="h-80 w-full" />
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="surface-card p-5 lg:col-span-8">
              <MonthCalendar
                year={calYear}
                month={calMonth}
                onMonthChange={(nextY, nextM) => {
                  setCalYear(nextY);
                  setCalMonth(nextM);
                  setYearFilter(String(nextY));
                }}
                eventsByDate={eventsByDate}
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
              />
            </div>

            <div className="surface-card space-y-4 p-5 lg:col-span-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Selected Date
                  </div>
                  <div className="font-display text-base font-bold text-slate-900 dark:text-white">
                    {formatDate(selectedDate)}
                  </div>
                </div>
                {canManage && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setFieldErrors({});
                      setForm({
                        holidayDate: selectedDate,
                        name: '',
                        holidayType: 'PUBLIC',
                        description: '',
                      });
                      setModalOpen(true);
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </Button>
                )}
              </div>

              {selectedDayHolidays.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No holidays on {formatDate(selectedDate)}.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {selectedDayHolidays.map((h) => (
                    <li
                      key={h.id}
                      className="rounded-xl border border-accent-200/80 bg-accent-50/60 p-3 dark:border-accent-900/50 dark:bg-accent-950/30"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {h.name}
                          </div>
                          {h.description && (
                            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                              {h.description}
                            </p>
                          )}
                        </div>
                        <Badge value={h.holidayType} />
                      </div>
                      {canManage && (
                        <div className="mt-2 flex justify-end">
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Remove holiday ${h.name}`}
                            disabled={deleteMutation.isPending}
                            className="text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/60"
                            onClick={() => setDeleteTarget(h)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Remove
                          </Button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )
      ) : (
        <div className="surface-card overflow-hidden">
          {holidaysQuery.isLoading ? (
            <SkeletonTable rows={6} columns={canManage ? 5 : 4} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="table-head">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Holiday Name</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Description</th>
                    {canManage && <th className="px-4 py-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="table-divide">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={canManage ? 5 : 4}>
                        <EmptyState message="No holidays found." />
                      </td>
                    </tr>
                  ) : (
                    filtered.map((h) => (
                      <tr key={h.id} className="table-row-hover">
                        <td className="px-4 py-3 font-mono font-semibold text-slate-900 dark:text-slate-100">
                          {formatDate(h.holidayDate)}
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">
                          {h.name}
                        </td>
                        <td className="px-4 py-3">
                          <Badge value={h.holidayType} />
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-400">
                          {h.description || '—'}
                        </td>
                        {canManage && (
                          <td className="px-4 py-3 text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              title="Remove holiday"
                              aria-label={`Remove holiday ${h.name}`}
                              disabled={deleteMutation.isPending}
                              className="text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/60"
                              onClick={() => setDeleteTarget(h)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <Modal open={modalOpen} onClose={closeModal} title="Add Holiday">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setFieldErrors({});
            createMutation.mutate({
              ...form,
              name: form.name.trim(),
              description: form.description?.trim() || undefined,
            });
          }}
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Date" required error={fieldErrors.holidayDate}>
              <input
                type="date"
                required
                value={form.holidayDate}
                onChange={(e) => setForm({ ...form, holidayDate: e.target.value })}
                className="input-field"
              />
            </FormField>
            <FormField label="Type" error={fieldErrors.holidayType}>
              <select
                value={form.holidayType || 'PUBLIC'}
                onChange={(e) => setForm({ ...form, holidayType: e.target.value as HolidayType })}
                className="input-field"
              >
                {HOLIDAY_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </FormField>
          </div>
          <FormField label="Holiday Name" required error={fieldErrors.name}>
            <input
              required
              maxLength={120}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Diwali / Independence Day"
              className="input-field"
            />
          </FormField>
          <FormField label="Description" error={fieldErrors.description}>
            <input
              maxLength={300}
              value={form.description || ''}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="input-field"
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={closeModal}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Saving...' : 'Save Holiday'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        title="Remove Holiday"
        message={`Remove holiday "${deleteTarget?.name || ''}" (${deleteTarget ? formatDate(deleteTarget.holidayDate) : ''})?`}
        confirmLabel="Remove Holiday"
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
