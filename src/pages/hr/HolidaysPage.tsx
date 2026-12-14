import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, Trash2 } from 'lucide-react';
import { hrApi, type HolidayPayload } from '../../api/hr.api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/ui/Toast';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { FilterMenu } from '../../components/ui/FilterMenu';
import { Modal } from '../../components/ui/Modal';
import { Spinner } from '../../components/ui/Spinner';
import type { HolidayType } from '../../types/erp';
import { formatDate, parseApiError } from '../../utils/format';

const HOLIDAY_TYPES: HolidayType[] = ['PUBLIC', 'COMPANY', 'OPTIONAL'];

export function HolidaysPage() {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();
  const canManage = hasPermission('HR_MANAGE');

  const currentYear = new Date().getFullYear();
  const [yearFilter, setYearFilter] = useState<string>(String(currentYear));
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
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
      setModalOpen(false);
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: hrApi.deleteHoliday,
    onSuccess: () => {
      showToast('Holiday deleted', 'success');
      qc.invalidateQueries({ queryKey: ['hr', 'holidays'] });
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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Holiday Calendar</h1>
          <p className="text-sm text-slate-500">Official company and national holidays for the calendar year.</p>
        </div>
        {canManage && (
          <Button
            onClick={() => {
              setForm({ holidayDate: '', name: '', holidayType: 'PUBLIC', description: '' });
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add Holiday
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search holiday name or description..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-field pl-9"
          />
        </div>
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
            setYearFilter(next.year || '');
            setTypeFilter(next.holidayType || '');
          }}
        />
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {holidaysQuery.isLoading ? (
          <Spinner />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Holiday Name</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Description</th>
                  {canManage && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((h) => (
                  <tr key={h.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900">
                      {formatDate(h.holidayDate)}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{h.name}</td>
                    <td className="px-4 py-3">
                      <Badge value={h.holidayType} />
                    </td>
                    <td className="px-4 py-3 text-slate-600">{h.description || '—'}</td>
                    {canManage && (
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-rose-600 hover:bg-rose-50"
                          onClick={() => {
                            if (window.confirm(`Remove holiday "${h.name}"?`)) {
                              deleteMutation.mutate(h.id);
                            }
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    )}
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={canManage ? 5 : 4} className="px-4 py-10 text-center text-slate-500">
                      No holidays found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Holiday">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate(form);
          }}
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Date *</label>
              <input
                type="date"
                required
                value={form.holidayDate}
                onChange={(e) => setForm({ ...form, holidayDate: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Type</label>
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
            </div>
          </div>
          <div>
            <label className="label-text">Holiday Name *</label>
            <input
              required
              maxLength={120}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Diwali / Independence Day"
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Description</label>
            <input
              maxLength={300}
              value={form.description || ''}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Saving...' : 'Save Holiday'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
