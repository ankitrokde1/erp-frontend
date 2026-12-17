import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LayoutGrid, List, Pencil, Plus, Trash2 } from 'lucide-react';
import { adminApi } from '../../api/admin.api';
import { SYSTEM_ROLES } from '../../constants/roles';
import { useAuth } from '../../context/authContextValue';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmployeeCard } from '../../components/ui/EmployeeCard';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { FilterMenu } from '../../components/ui/FilterMenu';
import { PageHeader } from '../../components/ui/PageHeader';
import { Pagination } from '../../components/ui/Pagination';
import { SkeletonTable } from '../../components/ui/Skeleton';
import { useToast } from '../../context/toastContextValue';
import { Toolbar } from '../../components/ui/Toolbar';
import { UserFormModal } from '../../components/users/UserFormModal';
import type { UserResponse } from '../../types/erp';
import { formatCurrency, formatDateTime, parseApiError } from '../../utils/format';

export function UsersPage() {
  const { hasPermission, hasAnyPermission, activeRole } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const canManage = hasPermission('USER_MANAGE');
  const canManageRoles = hasPermission('ROLE_MANAGE');
  const canViewSalary = hasAnyPermission(['PAYROLL_READ', 'PAYROLL_MANAGE']);

  const [viewMode, setViewMode] = useState<'cards' | 'table'>(() =>
    activeRole === 'ROLE_HR' ? 'cards' : 'table',
  );
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 300);
  const [deptFilter, setDeptFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE' | 'LOCKED'>('ALL');
  const [modalOpen, setModalOpen] = useState(
    () => canManage && searchParams.get('action') === 'onboard',
  );
  const [editing, setEditing] = useState<UserResponse | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UserResponse | null>(null);

  const closeModal = () => {
    setModalOpen(false);
    setEditing(null);
    if (searchParams.has('action')) setSearchParams({}, { replace: true });
  };

  const listQuery = useQuery({
    queryKey: ['admin', 'users', { page, search: debouncedSearch }],
    queryFn: () =>
      adminApi.listUsers({
        page,
        size: 20,
        search: debouncedSearch.trim() || undefined,
      }),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });

  const deptsQuery = useQuery({
    queryKey: ['admin', 'departments'],
    queryFn: adminApi.listDepartments,
    staleTime: 300_000,
  });

  const rolesQuery = useQuery({
    queryKey: ['admin', 'roles'],
    queryFn: adminApi.listRoles,
    enabled: canManageRoles,
    staleTime: 300_000,
  });

  const availableRoles: string[] = rolesQuery.data?.map((r) => r.name) || [...SYSTEM_ROLES];

  const filteredUsers = (listQuery.data?.content || []).filter((u) => {
    if (deptFilter && u.departmentCode !== deptFilter) return false;
    if (roleFilter && !u.roles.includes(roleFilter)) return false;
    if (statusFilter === 'ACTIVE' && (!u.active || u.locked)) return false;
    if (statusFilter === 'INACTIVE' && u.active) return false;
    if (statusFilter === 'LOCKED' && !u.locked) return false;
    return true;
  });

  const deleteMutation = useMutation({
    mutationFn: adminApi.deleteUser,
    onSuccess: () => {
      showToast('Employee deactivated and deleted', 'success');
      qc.invalidateQueries({ queryKey: ['admin', 'users'] });
      qc.invalidateQueries({ queryKey: ['users'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      setDeleteTarget(null);
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (u: UserResponse) => {
    setEditing(u);
    setModalOpen(true);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={canManage ? 'Employees' : 'Team Directory'}
        subtitle={
          canManage
            ? 'Onboard employees, manage employment details, and open full employee profiles.'
            : 'Read-only directory of team members, roles, reporting lines, and department details.'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Employee view mode"
              className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5 shadow-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                aria-label="People card view"
                aria-pressed={viewMode === 'cards'}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${viewMode === 'cards'
                    ? 'bg-brand-600 text-[var(--brand-on-primary)] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                  }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Cards
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-label="Table view"
                aria-pressed={viewMode === 'table'}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${viewMode === 'table'
                    ? 'bg-brand-600 text-[var(--brand-on-primary)] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                  }`}
              >
                <List className="h-3.5 w-3.5" />
                Table
              </button>
            </div>
            {canManage && (
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" />
                Onboard Employee
              </Button>
            )}
          </div>
        }
      />

      <Toolbar
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(0);
        }}
        searchPlaceholder="Search by employee code, name, or email..."
        rightSlot={
          <FilterMenu
            fields={[
              {
                key: 'departmentCode',
                label: 'Department',
                pageOnly: true,
                options: (deptsQuery.data || []).map((d) => ({ value: d.code, label: d.name })),
              },
              {
                key: 'role',
                label: 'Role',
                pageOnly: true,
                options: availableRoles.map((r) => ({ value: r, label: r })),
              },
              {
                key: 'status',
                label: 'Account Status',
                pageOnly: true,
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
        }
      />

      {listQuery.isError ? (
        <ErrorAlert
          error={listQuery.error}
          title="Failed to load employees"
          onRetry={() => listQuery.refetch()}
        />
      ) : listQuery.isLoading ? (
        <SkeletonTable rows={6} columns={canManage ? 8 : 7} />
      ) : viewMode === 'cards' ? (
        <div className="space-y-4">
          {filteredUsers.length === 0 ? (
            <div className="surface-card">
              <EmptyState message="No employees found." />
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filteredUsers.map((u) => (
                <EmployeeCard
                  key={u.id}
                  employee={u}
                  detailTo={`/hr/employees/${u.id}`}
                  canManage={canManage}
                  canViewSalary={canViewSalary}
                  deletePending={deleteMutation.isPending}
                  onEdit={openEdit}
                  onDelete={setDeleteTarget}
                />
              ))}
            </div>
          )}
          <div className="surface-card overflow-hidden">
            <Pagination page={listQuery.data?.page} onPageChange={setPage} />
          </div>
        </div>
      ) : (
        <div className="surface-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="table-head">
                <tr>
                  <th className="px-4 py-3">Emp Code</th>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Reporting Manager</th>
                  <th className="px-4 py-3">Status</th>
                  {canManage && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="table-divide">
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={canManage ? 8 : 7}>
                      <EmptyState message="No employees found." />
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((u) => (
                    <tr key={u.id} className="table-row-hover">
                      <td className="px-4 py-3 font-mono font-semibold text-brand-700 dark:text-brand-300">
                        <Link to={`/hr/employees/${u.id}`} className="hover:underline">
                          {u.employeeCode}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          to={`/hr/employees/${u.id}`}
                          className="font-semibold text-slate-900 hover:text-brand-700 hover:underline dark:text-white dark:hover:text-brand-300"
                        >
                          {u.fullName}
                        </Link>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {u.email} {u.designation ? `• ${u.designation}` : ''}
                        </div>
                        <div className="text-[11px] text-slate-400 dark:text-slate-500">
                          Last login: {formatDateTime(u.lastLoginAt)}
                          {canViewSalary && u.monthlySalary != null && u.monthlySalary > 0
                            ? ` • CTC/mo: ${formatCurrency(u.monthlySalary)}`
                            : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                        {u.departmentName || u.departmentCode || '—'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {u.roles.map((r) => (
                            <span
                              key={r}
                              className="rounded-md bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700 dark:bg-brand-900/40 dark:text-brand-300"
                            >
                              {r.replace('ROLE_', '')}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          value={u.employmentType || 'FULL_TIME'}
                          label={(u.employmentType || 'FULL_TIME').replace('_', ' ')}
                        />
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300">
                        {u.reportingManagerId && u.reportingManagerName ? (
                          <Link
                            to={`/hr/employees/${u.reportingManagerId}`}
                            className="font-medium text-brand-700 hover:underline dark:text-brand-300"
                          >
                            {u.reportingManagerName}
                          </Link>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1">
                          <Badge value={u.active ? 'ACTIVE' : 'INACTIVE'} />
                          {u.locked && <Badge value="LOCKED" />}
                        </div>
                      </td>
                      {canManage && (
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Edit ${u.fullName}`}
                              title="Edit employee"
                              onClick={() => openEdit(u)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Delete ${u.fullName}`}
                              title="Delete employee"
                              disabled={deleteMutation.isPending}
                              className="text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50"
                              onClick={() => setDeleteTarget(u)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <Pagination page={listQuery.data?.page} onPageChange={setPage} />
        </div>
      )}

      {modalOpen && (
        <UserFormModal
          key={editing ? `edit-${editing.id}` : 'create-user'}
          open={modalOpen}
          editing={editing}
          onClose={closeModal}
        />
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        title="Deactivate & Delete Employee"
        message={`Deactivate and delete ${deleteTarget?.fullName || ''} (${deleteTarget?.employeeCode || ''})? Active sessions will be revoked.`}
        confirmLabel="Deactivate & Delete"
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
