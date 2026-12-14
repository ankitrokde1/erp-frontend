import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { tasksApi, type TaskPayload } from '../api/tasks.api';
import { projectsApi } from '../api/projects.api';
import { adminApi } from '../api/admin.api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { FilterMenu, type FilterFieldConfig } from '../components/ui/FilterMenu';
import { Modal } from '../components/ui/Modal';
import { Pagination } from '../components/ui/Pagination';
import { Spinner } from '../components/ui/Spinner';
import type { TaskPriority, TaskResponse, TaskStatus, TaskType } from '../types/erp';
import { formatDate, parseApiError } from '../utils/format';

const TASK_TYPES: TaskType[] = ['FEATURE', 'BUG', 'SUPPORT_TICKET', 'INFRA_DEVOPS'];
const TASK_PRIORITIES: TaskPriority[] = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
const TASK_STATUSES: TaskStatus[] = ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'QA_TESTING', 'DONE', 'BLOCKED'];

export function TasksPage() {
  const { hasPermission, user } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();

  const canUpdate = hasPermission('TASK_UPDATE');
  const canManageProjects = hasPermission('PROJECT_MANAGE');
  const canReadUsers = hasPermission('USER_READ');

  const [tab, setTab] = useState<'my' | 'project'>('my');
  const [selectedProjectId, setSelectedProjectId] = useState<number>(0);
  const [projectFilter, setProjectFilter] = useState<number>(0);
  const [statusFilter, setStatusFilter] = useState<TaskStatus | ''>('');
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | ''>('');
  const [typeFilter, setTypeFilter] = useState<TaskType | ''>('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TaskResponse | null>(null);
  const [form, setForm] = useState<TaskPayload>({
    title: '',
    description: '',
    projectId: 0,
    assigneeId: null,
    taskType: 'FEATURE',
    priority: 'MEDIUM',
    status: 'TODO',
    estimatedHours: null,
    dueDate: '',
  });

  const projectsQuery = useQuery({
    queryKey: ['projects', 'all-for-tasks'],
    queryFn: () => projectsApi.list({ page: 0, size: 100 }),
  });

  useEffect(() => {
    if (!selectedProjectId && projectsQuery.data?.content.length) {
      setSelectedProjectId(projectsQuery.data.content[0].id);
    }
  }, [projectsQuery.data, selectedProjectId]);

  const usersQuery = useQuery({
    queryKey: ['users', 'dropdown'],
    queryFn: () => adminApi.listUsers({ page: 0, size: 100 }),
    enabled: modalOpen && canReadUsers,
  });

  const myTasksQuery = useQuery({
    queryKey: ['tasks', 'my', page],
    queryFn: () => tasksApi.listMy({ page, size: 30 }),
    enabled: tab === 'my',
  });

  const projectTasksQuery = useQuery({
    queryKey: ['tasks', 'project', selectedProjectId, page],
    queryFn: () => tasksApi.listByProject(selectedProjectId, { page, size: 30 }),
    enabled: tab === 'project' && canManageProjects && selectedProjectId > 0,
  });

  const activeQuery = tab === 'my' ? myTasksQuery : projectTasksQuery;

  const saveMutation = useMutation({
    mutationFn: (payload: TaskPayload) =>
      editing ? tasksApi.update(editing.id, payload) : tasksApi.create(payload),
    onSuccess: () => {
      showToast(editing ? 'Task updated' : 'Task created', 'success');
      qc.invalidateQueries({ queryKey: ['tasks'] });
      setModalOpen(false);
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => tasksApi.remove(id),
    onSuccess: () => {
      showToast('Task deleted', 'success');
      qc.invalidateQueries({ queryKey: ['tasks'] });
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const openCreate = () => {
    setEditing(null);
    setForm({
      title: '',
      description: '',
      projectId: selectedProjectId || projectsQuery.data?.content[0]?.id || 0,
      assigneeId: canManageProjects ? null : (user?.id ?? null),
      taskType: 'FEATURE',
      priority: 'MEDIUM',
      status: 'TODO',
      estimatedHours: null,
      dueDate: '',
    });
    setModalOpen(true);
  };

  const openEdit = (t: TaskResponse) => {
    setEditing(t);
    setForm({
      title: t.title,
      description: t.description || '',
      projectId: t.projectId,
      assigneeId: t.assigneeId,
      taskType: t.taskType,
      priority: t.priority,
      status: t.status,
      estimatedHours: t.estimatedHours,
      loggedHours: t.loggedHours,
      dueDate: t.dueDate || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveMutation.mutate({
      ...form,
      assigneeId: form.assigneeId || null,
      dueDate: form.dueDate || null,
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Tasks</h1>
          <p className="text-sm text-slate-500">Manage sprint tasks, bugs, priorities, and assignees.</p>
        </div>
        {canUpdate && (
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Create Task
          </Button>
        )}
      </div>

      {canManageProjects && (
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
              My Assigned Tasks
            </button>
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
              By Project
            </button>
          </div>

          {tab === 'project' && (
            <select
              value={selectedProjectId || ''}
              onChange={(e) => {
                setSelectedProjectId(Number(e.target.value));
                setPage(0);
              }}
              className="input-field w-72"
            >
              <option value="">Select a project...</option>
              {projectsQuery.data?.content.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.projectCode} — {p.name}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search by task key, title, assignee..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-field pl-9"
          />
        </div>
        <FilterMenu
          fields={[
            ...(tab === 'my'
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
            {
              key: 'status',
              label: 'Status',
              options: TASK_STATUSES.map((s) => ({ value: s, label: s.replace(/_/g, ' ') })),
            },
            {
              key: 'priority',
              label: 'Priority',
              options: TASK_PRIORITIES.map((p) => ({ value: p, label: p })),
            },
            {
              key: 'taskType',
              label: 'Task Type',
              options: TASK_TYPES.map((t) => ({ value: t, label: t.replace(/_/g, ' ') })),
            },
          ]}
          values={{
            ...(tab === 'my' && projectFilter ? { projectId: String(projectFilter) } : {}),
            ...(statusFilter ? { status: statusFilter } : {}),
            ...(priorityFilter ? { priority: priorityFilter } : {}),
            ...(typeFilter ? { taskType: typeFilter } : {}),
          }}
          onApply={(next) => {
            setProjectFilter(Number(next.projectId) || 0);
            setStatusFilter((next.status as TaskStatus) || '');
            setPriorityFilter((next.priority as TaskPriority) || '');
            setTypeFilter((next.taskType as TaskType) || '');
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
                    <th className="px-4 py-3">Key</th>
                    <th className="px-4 py-3">Title</th>
                    <th className="px-4 py-3">Type / Priority</th>
                    <th className="px-4 py-3">Assignee</th>
                    <th className="px-4 py-3">Hours</th>
                    <th className="px-4 py-3">Due</th>
                    <th className="px-4 py-3">Status</th>
                    {(canUpdate || canManageProjects) && <th className="px-4 py-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(() => {
                    const q = search.trim().toLowerCase();
                    const filtered = (activeQuery.data?.content || []).filter((t) => {
                      if (tab === 'my' && projectFilter && t.projectId !== projectFilter) return false;
                      if (statusFilter && t.status !== statusFilter) return false;
                      if (priorityFilter && t.priority !== priorityFilter) return false;
                      if (typeFilter && t.taskType !== typeFilter) return false;
                      if (
                        q &&
                        !t.taskKey.toLowerCase().includes(q) &&
                        !t.title.toLowerCase().includes(q) &&
                        !(t.assigneeName || '').toLowerCase().includes(q)
                      ) {
                        return false;
                      }
                      return true;
                    });
                    if (filtered.length === 0) {
                      return (
                        <tr>
                          <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                            No tasks found.
                          </td>
                        </tr>
                      );
                    }
                    return filtered.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono font-semibold text-brand-700">{t.taskKey}</td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{t.title}</div>
                        <div className="text-xs text-slate-500">{t.projectCode}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-xs font-medium text-slate-700">{t.taskType.replace(/_/g, ' ')}</div>
                        <div className="mt-1">
                          <Badge value={t.priority} />
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{t.assigneeName || 'Unassigned'}</td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-700">
                        {t.loggedHours}h / {t.estimatedHours ?? '—'}h
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{formatDate(t.dueDate)}</td>
                      <td className="px-4 py-3">
                        <Badge value={t.status} />
                      </td>
                      {(canUpdate || canManageProjects) && (
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            {canUpdate && (
                              <Button variant="ghost" size="sm" onClick={() => openEdit(t)}>
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                            )}
                            {canManageProjects && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                                onClick={() => {
                                  if (window.confirm(`Delete task ${t.taskKey}?`)) {
                                    deleteMutation.mutate(t.id);
                                  }
                                }}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                    ));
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
        title={editing ? `Edit Task (${editing.taskKey})` : 'Create Task'}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label-text">Title *</label>
            <input
              required
              maxLength={200}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="input-field"
            />
          </div>

          <div>
            <label className="label-text">Project *</label>
            <select
              required
              disabled={!!editing}
              value={form.projectId || ''}
              onChange={(e) => setForm({ ...form, projectId: Number(e.target.value) })}
              className="input-field"
            >
              <option value="">Select project...</option>
              {projectsQuery.data?.content.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.projectCode} — {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label-text">Assignee</label>
            {canManageProjects && canReadUsers ? (
              <select
                value={form.assigneeId ?? ''}
                onChange={(e) =>
                  setForm({ ...form, assigneeId: e.target.value ? Number(e.target.value) : null })
                }
                className="input-field"
              >
                <option value="">Unassigned</option>
                {usersQuery.data?.content
                  .filter((u) => u.active)
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.employeeCode} — {u.fullName}
                    </option>
                  ))}
              </select>
            ) : (
              <input
                type="text"
                disabled
                value={user?.fullName || 'Assigned to me'}
                className="input-field bg-slate-50 text-slate-600"
              />
            )}
          </div>

          <div>
            <label className="label-text">Task Type</label>
            <select
              value={form.taskType}
              onChange={(e) => setForm({ ...form, taskType: e.target.value as TaskType })}
              className="input-field"
            >
              {TASK_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-text">Priority</label>
            <select
              value={form.priority}
              onChange={(e) => setForm({ ...form, priority: e.target.value as TaskPriority })}
              className="input-field"
            >
              {TASK_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label-text">Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as TaskStatus })}
              className="input-field"
            >
              {TASK_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-text">Estimated Hours</label>
            <input
              type="number"
              min="0"
              step="0.25"
              value={form.estimatedHours ?? ''}
              onChange={(e) =>
                setForm({
                  ...form,
                  estimatedHours: e.target.value ? Number(e.target.value) : null,
                })
              }
              className="input-field"
            />
          </div>

          <div>
            <label className="label-text">Due Date</label>
            <input
              type="date"
              value={form.dueDate || ''}
              onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
              className="input-field"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="label-text">Description</label>
            <textarea
              rows={3}
              maxLength={2000}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="input-field"
            />
          </div>

          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : editing ? 'Update Task' : 'Create Task'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
