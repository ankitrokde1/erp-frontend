import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { adminApi, type CreateUserPayload, type UpdateUserPayload } from '../../api/admin.api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/ui/Toast';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { FilterMenu } from '../../components/ui/FilterMenu';
import { Modal } from '../../components/ui/Modal';
import { Pagination } from '../../components/ui/Pagination';
import { Spinner } from '../../components/ui/Spinner';
import type { EmploymentType, UserResponse } from '../../types/erp';
import { formatCurrency, formatDateTime, parseApiError } from '../../utils/format';

const FALLBACK_ROLES = [
  'ROLE_SUPER_ADMIN',
  'ROLE_HR',
  'ROLE_PROJECT_MANAGER',
  'ROLE_DEVELOPER',
  'ROLE_QA_ENGINEER',
  'ROLE_SUPPORT_EXECUTIVE',
];

const EMPLOYMENT_TYPES: EmploymentType[] = ['FULL_TIME', 'PART_TIME', 'INTERN', 'CONTRACT'];

export function UsersPage() {
  const { hasPermission, hasAnyPermission } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();

  const canManage = hasPermission('USER_MANAGE');
  const canManageRoles = hasPermission('ROLE_MANAGE');
  const canViewSalary = hasAnyPermission(['PAYROLL_READ', 'PAYROLL_MANAGE']);

  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE' | 'LOCKED'>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<UserResponse | null>(null);

  const [createForm, setCreateForm] = useState<CreateUserPayload>({
    employeeCode: '',
    fullName: '',
    email: '',
    password: '',
    phone: '',
    designation: '',
    departmentCode: '',
    joiningDate: '',
    employmentType: 'FULL_TIME',
    reportingManagerId: null,
    monthlySalary: 0,
    roles: ['ROLE_DEVELOPER'],
  });

  const [editForm, setEditForm] = useState<UpdateUserPayload>({
    fullName: '',
    phone: '',
    designation: '',
    departmentCode: '',
    joiningDate: '',
    exitDate: '',
    employmentType: 'FULL_TIME',
    reportingManagerId: null,
    monthlySalary: 0,
    active: true,
    locked: false,
    roles: ['ROLE_DEVELOPER'],
  });

  const listQuery = useQuery({
    queryKey: ['admin', 'users', { page, search }],
    queryFn: () => adminApi.listUsers({ page, size: 20, search: search.trim() || undefined }),
  });

  const deptsQuery = useQuery({
    queryKey: ['admin', 'departments'],
    queryFn: adminApi.listDepartments,
  });

  const rolesQuery = useQuery({
    queryKey: ['admin', 'roles'],
    queryFn: adminApi.listRoles,
    enabled: canManageRoles,
  });

  const availableRoles = rolesQuery.data?.map((r) => r.name) || FALLBACK_ROLES;

  const filteredUsers = (listQuery.data?.content || []).filter((u) => {
    if (deptFilter && u.departmentCode !== deptFilter) return false;
    if (roleFilter && !u.roles.includes(roleFilter)) return false;
    if (statusFilter === 'ACTIVE' && (!u.active || u.locked)) return false;
    if (statusFilter === 'INACTIVE' && u.active) return false;
    if (statusFilter === 'LOCKED' && !u.locked) return false;
    return true;
  });

  const createMutation = useMutation({
    mutationFn: adminApi.createUser,
    onSuccess: () => {
      showToast('Employee onboarded successfully', 'success');
      qc.invalidateQueries({ queryKey: ['admin', 'users'] });
      setModalOpen(false);
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: UpdateUserPayload }) =>
      adminApi.updateUser(id, payload),
    onSuccess: () => {
      showToast('Employee updated', 'success');
      qc.invalidateQueries({ queryKey: ['admin', 'users'] });
      setModalOpen(false);
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: adminApi.deleteUser,
    onSuccess: () => {
      showToast('Employee deactivated and deleted', 'success');
      qc.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const openCreate = () => {
    setEditing(null);
    setCreateForm({
      employeeCode: '',
      fullName: '',
      email: '',
      password: '',
      phone: '',
      designation: '',
      departmentCode: '',
      joiningDate: new Date().toISOString().slice(0, 10),
      employmentType: 'FULL_TIME',
      reportingManagerId: null,
      monthlySalary: 0,
      roles: ['ROLE_DEVELOPER'],
    });
    setModalOpen(true);
  };

  const openEdit = (u: UserResponse) => {
    setEditing(u);
    setEditForm({
      fullName: u.fullName,
      phone: u.phone || '',
      designation: u.designation || '',
      departmentCode: u.departmentCode || '',
      joiningDate: u.joiningDate || '',
      exitDate: u.exitDate || '',
      employmentType: u.employmentType || 'FULL_TIME',
      reportingManagerId: u.reportingManagerId ?? null,
      monthlySalary: u.monthlySalary ?? 0,
      active: u.active,
      locked: u.locked,
      roles: u.roles.length > 0 ? u.roles : ['ROLE_DEVELOPER'],
    });
    setModalOpen(true);
  };

  const toggleRole = (roleName: string, current: string[], setter: (next: string[]) => void) => {
    if (current.includes(roleName)) {
      if (current.length === 1) return; // @NotEmpty requires at least 1 role
      setter(current.filter((r) => r !== roleName));
    } else {
      setter([...current, roleName]);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Employees</h1>
          <p className="text-sm text-slate-500">Onboard employees, assign departments & roles, and manage account state.</p>
        </div>
        {canManage && (
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Onboard Employee
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search by employee code, name, or email..."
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
              key: 'departmentCode',
              label: 'Department',
              options: (deptsQuery.data || []).map((d) => ({ value: d.code, label: d.name })),
            },
            {
              key: 'role',
              label: 'Role',
              options: availableRoles.map((r) => ({ value: r, label: r })),
            },
            {
              key: 'status',
              label: 'Account Status',
              options: [
                { value: 'ACTIVE', label: 'Active' },
                { value: 'INACTIVE', label: 'Inactive' },
                { value: 'LOCKED', label: 'Locked' },
              ],
            },
          ]}
          values={{
            ...(deptFilter ? { departmentCode: deptFilter } : {}),
            ...(roleFilter ? { role: roleFilter } : {}),
            ...(statusFilter !== 'ALL' ? { status: statusFilter } : {}),
          }}
          onApply={(next) => {
            setDeptFilter(next.departmentCode || '');
            setRoleFilter(next.role || '');
            setStatusFilter((next.status as 'ACTIVE' | 'INACTIVE' | 'LOCKED') || 'ALL');
          }}
        />
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {listQuery.isLoading ? (
          <Spinner />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Emp Code</th>
                    <th className="px-4 py-3">Employee</th>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3">Roles</th>
                    <th className="px-4 py-3">Last Login</th>
                    <th className="px-4 py-3">Status</th>
                    {canManage && <th className="px-4 py-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono font-semibold text-slate-900">{u.employeeCode}</td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{u.fullName}</div>
                        <div className="text-xs text-slate-500">
                          {u.email} {u.designation ? `• ${u.designation}` : ''}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {(u.employmentType || 'FULL_TIME').replace('_', ' ')}
                          {u.reportingManagerName ? ` • Mgr: ${u.reportingManagerName}` : ''}
                          {canViewSalary && u.monthlySalary != null && u.monthlySalary > 0
                            ? ` • CTC/mo: ${formatCurrency(u.monthlySalary)}`
                            : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{u.departmentCode || '—'}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {u.roles.map((r) => (
                            <span
                              key={r}
                              className="rounded-md bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700"
                            >
                              {r.replace('ROLE_', '')}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{formatDateTime(u.lastLoginAt)}</td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1">
                          <Badge value={u.active ? 'ACTIVE' : 'INACTIVE'} />
                          {u.locked && <Badge value="LOCKED" />}
                        </div>
                      </td>
                      {canManage && (
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex gap-1">
                            <Button variant="ghost" size="sm" onClick={() => openEdit(u)}>
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-rose-600 hover:bg-rose-50"
                              onClick={() => {
                                if (window.confirm(`Deactivate and delete ${u.fullName}?`)) {
                                  deleteMutation.mutate(u.id);
                                }
                              }}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                  {filteredUsers.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                        No employees found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <Pagination page={listQuery.data?.page} onPageChange={setPage} />
          </>
        )}
      </div>

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Employee (${editing.employeeCode})` : 'Onboard New Employee'}
        size="lg"
      >
        {!editing ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate({
                ...createForm,
                departmentCode: createForm.departmentCode || undefined,
                joiningDate: createForm.joiningDate || undefined,
                reportingManagerId: createForm.reportingManagerId || undefined,
                monthlySalary: canViewSalary ? Number(createForm.monthlySalary) || 0 : undefined,
              });
            }}
            className="grid gap-4 sm:grid-cols-2"
          >
            <div>
              <label className="label-text">Employee Code *</label>
              <input
                required
                maxLength={30}
                value={createForm.employeeCode}
                onChange={(e) => setCreateForm({ ...createForm, employeeCode: e.target.value })}
                placeholder="EMP-002"
                className="input-field font-mono uppercase"
              />
            </div>
            <div>
              <label className="label-text">Full Name *</label>
              <input
                required
                maxLength={120}
                value={createForm.fullName}
                onChange={(e) => setCreateForm({ ...createForm, fullName: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Email *</label>
              <input
                type="email"
                required
                value={createForm.email}
                onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Temporary Password (8–64) *</label>
              <input
                type="password"
                required
                minLength={8}
                maxLength={64}
                value={createForm.password}
                onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Phone</label>
              <input
                maxLength={20}
                value={createForm.phone}
                onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Designation</label>
              <input
                maxLength={100}
                value={createForm.designation}
                onChange={(e) => setCreateForm({ ...createForm, designation: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Department</label>
              <select
                value={createForm.departmentCode}
                onChange={(e) => setCreateForm({ ...createForm, departmentCode: e.target.value })}
                className="input-field"
              >
                <option value="">None</option>
                {deptsQuery.data
                  ?.filter((d) => d.active)
                  .map((d) => (
                    <option key={d.id} value={d.code}>
                      {d.code} — {d.name}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="label-text">Employment Type</label>
              <select
                value={createForm.employmentType || 'FULL_TIME'}
                onChange={(e) =>
                  setCreateForm({ ...createForm, employmentType: e.target.value as EmploymentType })
                }
                className="input-field"
              >
                {EMPLOYMENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t.replace('_', ' ')}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Joining Date</label>
              <input
                type="date"
                value={createForm.joiningDate || ''}
                onChange={(e) => setCreateForm({ ...createForm, joiningDate: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Reporting Manager</label>
              <select
                value={createForm.reportingManagerId || ''}
                onChange={(e) =>
                  setCreateForm({
                    ...createForm,
                    reportingManagerId: e.target.value ? Number(e.target.value) : null,
                  })
                }
                className="input-field"
              >
                <option value="">None</option>
                {listQuery.data?.content
                  .filter((m) => m.active)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.employeeCode} — {m.fullName}
                    </option>
                  ))}
              </select>
            </div>
            {canViewSalary && (
              <div className="sm:col-span-2">
                <label className="label-text">Monthly Gross Salary (INR)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={createForm.monthlySalary ?? 0}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, monthlySalary: Number(e.target.value) })
                  }
                  className="input-field"
                />
              </div>
            )}
            <div className="sm:col-span-2">
              <label className="label-text">Roles (at least 1) *</label>
              <div className="flex flex-wrap gap-2">
                {availableRoles.map((r) => (
                  <label
                    key={r}
                    className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium"
                  >
                    <input
                      type="checkbox"
                      checked={createForm.roles.includes(r)}
                      onChange={() =>
                        toggleRole(r, createForm.roles, (roles) =>
                          setCreateForm({ ...createForm, roles }),
                        )
                      }
                    />
                    {r}
                  </label>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2 sm:col-span-2">
              <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? 'Creating...' : 'Create Employee'}
              </Button>
            </div>
          </form>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateMutation.mutate({
                id: editing.id,
                payload: {
                  ...editForm,
                  departmentCode: editForm.departmentCode || undefined,
                  joiningDate: editForm.joiningDate || undefined,
                  exitDate: editForm.exitDate || undefined,
                  reportingManagerId: editForm.reportingManagerId || undefined,
                  monthlySalary: canViewSalary ? Number(editForm.monthlySalary) || 0 : undefined,
                },
              });
            }}
            className="grid gap-4 sm:grid-cols-2"
          >
            <div>
              <label className="label-text">Full Name *</label>
              <input
                required
                maxLength={120}
                value={editForm.fullName}
                onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Phone</label>
              <input
                maxLength={20}
                value={editForm.phone}
                onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Designation</label>
              <input
                maxLength={100}
                value={editForm.designation}
                onChange={(e) => setEditForm({ ...editForm, designation: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Department</label>
              <select
                value={editForm.departmentCode}
                onChange={(e) => setEditForm({ ...editForm, departmentCode: e.target.value })}
                className="input-field"
              >
                <option value="">None</option>
                {deptsQuery.data?.map((d) => (
                  <option key={d.id} value={d.code}>
                    {d.code} — {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Employment Type</label>
              <select
                value={editForm.employmentType || 'FULL_TIME'}
                onChange={(e) =>
                  setEditForm({ ...editForm, employmentType: e.target.value as EmploymentType })
                }
                className="input-field"
              >
                {EMPLOYMENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t.replace('_', ' ')}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Reporting Manager</label>
              <select
                value={editForm.reportingManagerId || ''}
                onChange={(e) =>
                  setEditForm({
                    ...editForm,
                    reportingManagerId: e.target.value ? Number(e.target.value) : null,
                  })
                }
                className="input-field"
              >
                <option value="">None</option>
                {listQuery.data?.content
                  .filter((m) => m.active && m.id !== editing.id)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.employeeCode} — {m.fullName}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="label-text">Joining Date</label>
              <input
                type="date"
                value={editForm.joiningDate || ''}
                onChange={(e) => setEditForm({ ...editForm, joiningDate: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Exit / Relieving Date</label>
              <input
                type="date"
                value={editForm.exitDate || ''}
                onChange={(e) => setEditForm({ ...editForm, exitDate: e.target.value })}
                className="input-field"
              />
            </div>
            {canViewSalary && (
              <div className="sm:col-span-2">
                <label className="label-text">Monthly Gross Salary (INR)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={editForm.monthlySalary ?? 0}
                  onChange={(e) =>
                    setEditForm({ ...editForm, monthlySalary: Number(e.target.value) })
                  }
                  className="input-field"
                />
              </div>
            )}
            <div className="flex gap-6 sm:col-span-2">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={editForm.active ?? true}
                  onChange={(e) => setEditForm({ ...editForm, active: e.target.checked })}
                />
                Active Account
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={editForm.locked ?? false}
                  onChange={(e) => setEditForm({ ...editForm, locked: e.target.checked })}
                />
                Locked
              </label>
            </div>
            <div className="sm:col-span-2">
              <label className="label-text">Roles (at least 1) *</label>
              <div className="flex flex-wrap gap-2">
                {availableRoles.map((r) => (
                  <label
                    key={r}
                    className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium"
                  >
                    <input
                      type="checkbox"
                      checked={editForm.roles.includes(r)}
                      onChange={() =>
                        toggleRole(r, editForm.roles, (roles) => setEditForm({ ...editForm, roles }))
                      }
                    />
                    {r}
                  </label>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2 sm:col-span-2">
              <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
