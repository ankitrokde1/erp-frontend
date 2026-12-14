import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { projectsApi, type ProjectPayload } from '../api/projects.api';
import { clientsApi } from '../api/clients.api';
import { adminApi } from '../api/admin.api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { FilterMenu, type FilterFieldConfig } from '../components/ui/FilterMenu';
import { Modal } from '../components/ui/Modal';
import { Pagination } from '../components/ui/Pagination';
import { Spinner } from '../components/ui/Spinner';
import type { BillingType, ProjectResponse, ProjectStatus } from '../types/erp';
import { formatCurrency, formatDate, parseApiError } from '../utils/format';

const PROJECT_STATUSES: ProjectStatus[] = ['PROPOSED', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETED', 'CANCELLED'];
const BILLING_TYPES: BillingType[] = ['FIXED_PRICE', 'TIME_AND_MATERIAL', 'RETAINER'];

export function ProjectsPage() {
  const { hasPermission, hasRole, user } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();

  const canManage = hasPermission('PROJECT_MANAGE');
  const canViewFinancials = canManage || hasPermission('BILLING_READ');
  const canReadClients = hasPermission('CLIENT_READ');
  const canReadUsers = hasPermission('USER_READ');
  const isSuperAdmin = hasRole('ROLE_SUPER_ADMIN');

  const [page, setPage] = useState(0);
  const [status, setStatus] = useState<ProjectStatus | ''>('');
  const [billingFilter, setBillingFilter] = useState<BillingType | ''>('');
  const [clientFilter, setClientFilter] = useState<number>(0);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProjectResponse | null>(null);
  const [form, setForm] = useState<ProjectPayload>({
    projectCode: '',
    name: '',
    description: '',
    clientId: 0,
    projectManagerId: user?.id || 1,
    billingType: 'FIXED_PRICE',
    budgetAmount: 0,
    currency: 'INR',
    startDate: '',
    targetEndDate: '',
    status: 'PROPOSED',
  });

  const { data, isLoading } = useQuery({
    queryKey: ['projects', { page, status, search }],
    queryFn: () =>
      projectsApi.list({
        page,
        size: 20,
        status: status || undefined,
        search: search.trim() || undefined,
      }),
  });

  const clientsQuery = useQuery({
    queryKey: ['clients', 'dropdown'],
    queryFn: () => clientsApi.list({ page: 0, size: 100 }),
    enabled: canReadClients,
  });

  const usersQuery = useQuery({
    queryKey: ['users', 'dropdown'],
    queryFn: () => adminApi.listUsers({ page: 0, size: 100 }),
    enabled: modalOpen && canReadUsers,
  });

  const saveMutation = useMutation({
    mutationFn: (payload: ProjectPayload) =>
      editing ? projectsApi.update(editing.id, payload) : projectsApi.create(payload),
    onSuccess: () => {
      showToast(editing ? 'Project updated' : 'Project created', 'success');
      qc.invalidateQueries({ queryKey: ['projects'] });
      setModalOpen(false);
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => projectsApi.remove(id),
    onSuccess: () => {
      showToast('Project deleted', 'success');
      qc.invalidateQueries({ queryKey: ['projects'] });
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const openCreate = () => {
    setEditing(null);
    setForm({
      projectCode: '',
      name: '',
      description: '',
      clientId: clientsQuery.data?.content[0]?.id || 0,
      projectManagerId: user?.id || 1,
      billingType: 'FIXED_PRICE',
      budgetAmount: 0,
      currency: 'INR',
      startDate: '',
      targetEndDate: '',
      status: 'PROPOSED',
    });
    setModalOpen(true);
  };

  const openEdit = (p: ProjectResponse) => {
    setEditing(p);
    setForm({
      projectCode: p.projectCode,
      name: p.name,
      description: p.description || '',
      clientId: p.clientId,
      projectManagerId: p.projectManagerId,
      billingType: p.billingType,
      budgetAmount: p.budgetAmount ?? 0,
      currency: p.currency,
      startDate: p.startDate || '',
      targetEndDate: p.targetEndDate || '',
      status: p.status,
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveMutation.mutate({
      ...form,
      startDate: form.startDate || undefined,
      targetEndDate: form.targetEndDate || undefined,
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {canViewFinancials ? 'Projects' : 'My Assigned Projects'}
          </h1>
          <p className="text-sm text-slate-500">
            {canViewFinancials
              ? 'Track client projects, budgets, timelines, and project managers.'
              : 'Projects where you have assigned tasks or project management responsibility.'}
          </p>
        </div>
        {canManage && (
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            New Project
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search by project code or name..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            className="input-field pl-9"
          />
        </div>
        <FilterMenu
          fields={[
            {
              key: 'status',
              label: 'Status',
              options: PROJECT_STATUSES.map((s) => ({ value: s, label: s.replace(/_/g, ' ') })),
            },
            {
              key: 'billingType',
              label: 'Billing Type',
              options: BILLING_TYPES.map((b) => ({ value: b, label: b.replace(/_/g, ' ') })),
            },
            ...(canReadClients
              ? [
                  {
                    key: 'clientId',
                    label: 'Client',
                    options: (clientsQuery.data?.content || []).map((c) => ({
                      value: String(c.id),
                      label: `${c.clientCode} — ${c.companyName}`,
                    })),
                  } satisfies FilterFieldConfig,
                ]
              : []),
          ]}
          values={{
            ...(status ? { status } : {}),
            ...(billingFilter ? { billingType: billingFilter } : {}),
            ...(clientFilter ? { clientId: String(clientFilter) } : {}),
          }}
          onApply={(next) => {
            setStatus((next.status as ProjectStatus) || '');
            setBillingFilter((next.billingType as BillingType) || '');
            setClientFilter(Number(next.clientId) || 0);
            setPage(0);
          }}
        />
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {isLoading ? (
          <Spinner />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Project & Client</th>
                    <th className="px-4 py-3">Manager</th>
                    <th className="px-4 py-3">{canViewFinancials ? 'Budget & Payments' : 'Billing Type'}</th>
                    <th className="px-4 py-3">Timeline</th>
                    <th className="px-4 py-3">Status</th>
                    {(canManage || isSuperAdmin) && <th className="px-4 py-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(() => {
                    const filtered = (data?.content || []).filter((p) => {
                      if (billingFilter && p.billingType !== billingFilter) return false;
                      if (clientFilter && p.clientId !== clientFilter) return false;
                      return true;
                    });
                    if (filtered.length === 0) {
                      return (
                        <tr>
                          <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                            No projects found.
                          </td>
                        </tr>
                      );
                    }
                    return filtered.map((p) => {
                      const budget = p.budgetAmount ?? 0;
                      const paid = p.paidAmount ?? 0;
                      const invoiced = p.invoicedAmount ?? 0;
                      const hasBudget = canViewFinancials && budget > 0;
                      const remaining = hasBudget ? Math.max(0, budget - paid) : 0;
                      const paidPct = hasBudget ? Math.min(100, Math.round((paid / budget) * 100)) : 0;
                      return (
                        <tr key={p.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-mono font-semibold text-slate-900">{p.projectCode}</td>
                          <td className="px-4 py-3">
                            <div className="font-semibold text-slate-900">{p.name}</div>
                            <div className="text-xs text-slate-500">{p.clientName}</div>
                          </td>
                          <td className="px-4 py-3 text-slate-700">{p.projectManagerName}</td>
                          <td className="min-w-[180px] px-4 py-3">
                            {canViewFinancials ? (
                              <>
                                <div className="font-semibold text-slate-900">
                                  Budget: {formatCurrency(budget, p.currency)}
                                </div>
                                <div className="mt-0.5 text-xs text-emerald-700">
                                  Paid: <strong>{formatCurrency(paid, p.currency)}</strong>
                                  {hasBudget && (
                                    <span className="text-slate-500">
                                      {' '}• Rem: {formatCurrency(remaining, p.currency)}
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  Invoiced: {formatCurrency(invoiced, p.currency)} • {p.billingType.replace(/_/g, ' ')}
                                </div>
                                {hasBudget && (
                                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                                    <div
                                      className="h-full rounded-full bg-emerald-500 transition-all"
                                      style={{ width: `${paidPct}%` }}
                                    />
                                  </div>
                                )}
                              </>
                            ) : (
                              <div className="text-xs font-medium text-slate-700">
                                {p.billingType.replace(/_/g, ' ')}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">
                            <div>Start: {formatDate(p.startDate)}</div>
                            <div>End: {formatDate(p.targetEndDate)}</div>
                          </td>
                          <td className="px-4 py-3">
                            <Badge value={p.status} />
                          </td>
                          {(canManage || isSuperAdmin) && (
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-1">
                                {canManage && (
                                  <Button variant="ghost" size="sm" onClick={() => openEdit(p)}>
                                    <Pencil className="h-3.5 w-3.5" />
                                  </Button>
                                )}
                                {isSuperAdmin && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                                    onClick={() => {
                                      if (window.confirm(`Delete project ${p.name}?`)) {
                                        deleteMutation.mutate(p.id);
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
                      );
                    });
                  })()}
                </tbody>
              </table>
            </div>
            <Pagination page={data?.page} onPageChange={setPage} />
          </>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Project (${editing.projectCode})` : 'Create New Project'}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label-text">Project Code *</label>
            <input
              required
              maxLength={30}
              disabled={!!editing}
              value={form.projectCode}
              onChange={(e) => setForm({ ...form, projectCode: e.target.value })}
              placeholder="PRJ-001"
              className="input-field font-mono uppercase"
            />
          </div>
          <div>
            <label className="label-text">Project Name *</label>
            <input
              required
              maxLength={150}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="input-field"
            />
          </div>

          <div>
            <label className="label-text">Client *</label>
            {canReadClients ? (
              <select
                required
                disabled={!!editing}
                value={form.clientId || ''}
                onChange={(e) => setForm({ ...form, clientId: Number(e.target.value) })}
                className="input-field"
              >
                <option value="">Select client...</option>
                {clientsQuery.data?.content.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.clientCode} — {c.companyName}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="number"
                required
                disabled={!!editing}
                value={form.clientId || ''}
                onChange={(e) => setForm({ ...form, clientId: Number(e.target.value) })}
                placeholder="Client ID"
                className="input-field"
              />
            )}
          </div>

          <div>
            <label className="label-text">Project Manager *</label>
            {canReadUsers ? (
              <select
                required
                value={form.projectManagerId || ''}
                onChange={(e) => setForm({ ...form, projectManagerId: Number(e.target.value) })}
                className="input-field"
              >
                <option value="">Select manager...</option>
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
                type="number"
                required
                value={form.projectManagerId || ''}
                onChange={(e) => setForm({ ...form, projectManagerId: Number(e.target.value) })}
                className="input-field"
              />
            )}
          </div>

          <div>
            <label className="label-text">Billing Type</label>
            <select
              value={form.billingType}
              onChange={(e) => setForm({ ...form, billingType: e.target.value as BillingType })}
              className="input-field"
            >
              {BILLING_TYPES.map((b) => (
                <option key={b} value={b}>
                  {b.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-text">Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as ProjectStatus })}
              className="input-field"
            >
              {PROJECT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label-text">Budget Amount</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.budgetAmount ?? 0}
              onChange={(e) => setForm({ ...form, budgetAmount: Number(e.target.value) })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Currency</label>
            <input
              disabled={!!editing}
              value={form.currency}
              onChange={(e) => setForm({ ...form, currency: e.target.value })}
              placeholder="INR"
              className="input-field uppercase"
            />
          </div>

          <div>
            <label className="label-text">Start Date</label>
            <input
              type="date"
              value={form.startDate || ''}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Target End Date</label>
            <input
              type="date"
              value={form.targetEndDate || ''}
              onChange={(e) => setForm({ ...form, targetEndDate: e.target.value })}
              className="input-field"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="label-text">Description</label>
            <textarea
              rows={2}
              maxLength={1000}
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
              {saveMutation.isPending ? 'Saving...' : editing ? 'Save Changes' : 'Create Project'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
