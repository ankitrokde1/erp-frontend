import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { timesheetsApi, type LogTimesheetPayload } from '../api/timesheets.api';
import { tasksApi } from '../api/tasks.api';
import { projectsApi } from '../api/projects.api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { FilterMenu, type FilterFieldConfig } from '../components/ui/FilterMenu';
import { Modal } from '../components/ui/Modal';
import { Pagination } from '../components/ui/Pagination';
import { Spinner } from '../components/ui/Spinner';
import type { TimesheetResponse } from '../types/erp';
import { formatDate, parseApiError } from '../utils/format';

export function TimesheetsPage() {
  const { hasPermission, user } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();

  const canLog = hasPermission('TASK_UPDATE');
  const canManageProject = hasPermission('PROJECT_MANAGE');
  const canReadProjects = hasPermission('PROJECT_READ');

  const [tab, setTab] = useState<'my' | 'project'>('my');
  const [selectedProjectId, setSelectedProjectId] = useState<number>(0);
  const [billableFilter, setBillableFilter] = useState<'ALL' | 'BILLABLE' | 'NON_BILLABLE'>('ALL');
  const [myProjectFilter, setMyProjectFilter] = useState<number>(0);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TimesheetResponse | null>(null);
  const [form, setForm] = useState<LogTimesheetPayload>({
    taskId: 0,
    workDate: new Date().toISOString().slice(0, 10),
    hoursLogged: 1,
    billable: true,
    workSummary: '',
  });

  const projectsQuery = useQuery({
    queryKey: ['projects', 'for-timesheets'],
    queryFn: () => projectsApi.list({ page: 0, size: 100 }),
    enabled: canReadProjects,
  });

  useEffect(() => {
    if (!selectedProjectId && projectsQuery.data?.content.length) {
      setSelectedProjectId(projectsQuery.data.content[0].id);
    }
  }, [projectsQuery.data, selectedProjectId]);

  const myTasksQuery = useQuery({
    queryKey: ['tasks', 'my', 'for-timesheet'],
    queryFn: () => tasksApi.listMy({ page: 0, size: 100 }),
    enabled: modalOpen,
  });

  const myQuery = useQuery({
    queryKey: ['timesheets', 'my', page],
    queryFn: () => timesheetsApi.listMy({ page, size: 30 }),
    enabled: tab === 'my',
  });

  const projectQuery = useQuery({
    queryKey: ['timesheets', 'project', selectedProjectId, page],
    queryFn: () => timesheetsApi.listByProject(selectedProjectId, { page, size: 50 }),
    enabled: tab === 'project' && canManageProject && selectedProjectId > 0,
  });

  const activeQuery = tab === 'my' ? myQuery : projectQuery;

  const saveMutation = useMutation({
    mutationFn: (payload: LogTimesheetPayload) =>
      editing ? timesheetsApi.update(editing.id, payload) : timesheetsApi.log(payload),
    onSuccess: () => {
      showToast(editing ? 'Timesheet updated' : 'Work hours logged', 'success');
      qc.invalidateQueries({ queryKey: ['timesheets'] });
      qc.invalidateQueries({ queryKey: ['tasks'] });
      setModalOpen(false);
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => timesheetsApi.remove(id),
    onSuccess: () => {
      showToast('Timesheet deleted and task hours rolled back', 'success');
      qc.invalidateQueries({ queryKey: ['timesheets'] });
      qc.invalidateQueries({ queryKey: ['tasks'] });
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const openCreate = () => {
    setEditing(null);
    setForm({
      taskId: myTasksQuery.data?.content[0]?.id || 0,
      workDate: new Date().toISOString().slice(0, 10),
      hoursLogged: 1,
      billable: true,
      workSummary: '',
    });
    setModalOpen(true);
  };

  const openEdit = (ts: TimesheetResponse) => {
    setEditing(ts);
    setForm({
      taskId: ts.taskId,
      workDate: ts.workDate,
      hoursLogged: ts.hoursLogged,
      billable: ts.billable,
      workSummary: ts.workSummary,
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveMutation.mutate(form);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Timesheets</h1>
          <p className="text-sm text-slate-500">Log daily task hours (0.25 to 16.00 hrs/day) and track billable work.</p>
        </div>
        {canLog && (
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Log Work Hours
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setTab('my');
              setPage(0);
            }}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === 'my' ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            My Timesheets
          </button>
          {canManageProject && (
            <button
              type="button"
              onClick={() => {
                setTab('project');
                setPage(0);
              }}
              className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                tab === 'project' ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Project Timesheets
            </button>
          )}
        </div>

        {tab === 'project' && canManageProject && (
          <select
            value={selectedProjectId || ''}
            onChange={(e) => {
              setSelectedProjectId(Number(e.target.value));
              setPage(0);
            }}
            className="input-field w-72"
          >
            <option value="">Select project...</option>
            {projectsQuery.data?.content.map((p) => (
              <option key={p.id} value={p.id}>
                {p.projectCode} — {p.name}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search by task key, title, summary..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-field pl-9"
          />
        </div>
        <FilterMenu
          fields={[
            {
              key: 'billable',
              label: 'Work Type',
              options: [
                { value: 'BILLABLE', label: 'Billable Only' },
                { value: 'NON_BILLABLE', label: 'Non-Billable Only' },
              ],
            },
            ...(tab === 'my' && canReadProjects
              ? [
                  {
                    key: 'projectId',
                    label: 'Project',
                    options: (projectsQuery.data?.content || []).map((p) => ({
                      value: String(p.id),
                      label: `${p.projectCode} — ${p.name}`,
                    })),
                  } satisfies FilterFieldConfig,
                ]
              : []),
          ]}
          values={{
            ...(billableFilter !== 'ALL' ? { billable: billableFilter } : {}),
            ...(tab === 'my' && myProjectFilter ? { projectId: String(myProjectFilter) } : {}),
          }}
          onApply={(next) => {
            setBillableFilter((next.billable as 'BILLABLE' | 'NON_BILLABLE') || 'ALL');
            setMyProjectFilter(Number(next.projectId) || 0);
          }}
        />
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {activeQuery.isLoading ? (
          <Spinner />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    {tab === 'project' && <th className="px-4 py-3">Employee</th>}
                    <th className="px-4 py-3">Task</th>
                    <th className="px-4 py-3">Hours</th>
                    <th className="px-4 py-3">Billable</th>
                    <th className="px-4 py-3">Work Summary</th>
                    {canLog && <th className="px-4 py-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(() => {
                    const q = search.trim().toLowerCase();
                    const filtered = (activeQuery.data?.content || []).filter((ts) => {
                      if (billableFilter === 'BILLABLE' && !ts.billable) return false;
                      if (billableFilter === 'NON_BILLABLE' && ts.billable) return false;
                      if (tab === 'my' && myProjectFilter && ts.projectId !== myProjectFilter) return false;
                      if (
                        q &&
                        !ts.taskKey.toLowerCase().includes(q) &&
                        !ts.taskTitle.toLowerCase().includes(q) &&
                        !ts.workSummary.toLowerCase().includes(q) &&
                        !ts.employeeName.toLowerCase().includes(q)
                      ) {
                        return false;
                      }
                      return true;
                    });
                    if (filtered.length === 0) {
                      return (
                        <tr>
                          <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                            No timesheet entries found.
                          </td>
                        </tr>
                      );
                    }
                    return filtered.map((ts) => {
                    const canModify = canLog && (canManageProject || ts.employeeId === user?.id);
                    return (
                      <tr key={ts.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 text-slate-700">{formatDate(ts.workDate)}</td>
                        {tab === 'project' && (
                          <td className="px-4 py-3">
                            <div className="font-semibold text-slate-900">{ts.employeeName}</div>
                            <div className="font-mono text-xs text-slate-500">{ts.employeeCode}</div>
                          </td>
                        )}
                        <td className="px-4 py-3">
                          <div className="font-mono text-xs font-semibold text-brand-700">{ts.taskKey}</div>
                          <div className="text-slate-900">{ts.taskTitle}</div>
                        </td>
                        <td className="px-4 py-3 font-mono font-semibold text-slate-900">{ts.hoursLogged}h</td>
                        <td className="px-4 py-3">
                          <Badge value={ts.billable ? 'ACTIVE' : 'INACTIVE'} label={ts.billable ? 'Billable' : 'Non-Billable'} />
                        </td>
                        <td className="max-w-xs truncate px-4 py-3 text-slate-700" title={ts.workSummary}>
                          {ts.workSummary}
                        </td>
                        {canLog && (
                          <td className="px-4 py-3 text-right">
                            {canModify && (
                              <div className="inline-flex items-center gap-1">
                                <Button variant="ghost" size="sm" onClick={() => openEdit(ts)}>
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                                  onClick={() => {
                                    if (window.confirm('Delete this timesheet entry?')) {
                                      deleteMutation.mutate(ts.id);
                                    }
                                  }}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                    });
                  })()}
                </tbody>
              </table>
            </div>
            <Pagination page={activeQuery.data?.page} onPageChange={setPage} />
          </>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Update Timesheet Entry' : 'Log Work Hours'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label-text">Task *</label>
            {myTasksQuery.data && myTasksQuery.data.content.length > 0 ? (
              <select
                required
                value={form.taskId || ''}
                onChange={(e) => setForm({ ...form, taskId: Number(e.target.value) })}
                className="input-field"
              >
                <option value="">Select task...</option>
                {myTasksQuery.data.content.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.taskKey} — {t.title}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="number"
                required
                value={form.taskId || ''}
                onChange={(e) => setForm({ ...form, taskId: Number(e.target.value) })}
                placeholder="Enter Task ID"
                className="input-field"
              />
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Work Date *</label>
              <input
                type="date"
                required
                value={form.workDate}
                onChange={(e) => setForm({ ...form, workDate: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Hours (0.25 – 16.00) *</label>
              <input
                type="number"
                required
                min="0.25"
                max="16"
                step="0.25"
                value={form.hoursLogged}
                onChange={(e) => setForm({ ...form, hoursLogged: Number(e.target.value) })}
                className="input-field"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={form.billable ?? true}
              onChange={(e) => setForm({ ...form, billable: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-brand-600"
            />
            Billable hours
          </label>

          <div>
            <label className="label-text">Work Summary *</label>
            <textarea
              rows={3}
              required
              maxLength={1000}
              value={form.workSummary}
              onChange={(e) => setForm({ ...form, workSummary: e.target.value })}
              className="input-field"
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : editing ? 'Update Entry' : 'Log Hours'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
