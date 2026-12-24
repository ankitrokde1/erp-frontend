import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { adminApi, type CreateUserPayload, type UpdateUserPayload } from '../../api/admin.api';
import { EMPLOYMENT_TYPES } from '../../constants/enums';
import { SYSTEM_ROLES } from '../../constants/roles';
import { useAuth } from '../../context/authContextValue';
import { useAllPages } from '../../hooks/useAllPages';
import type { EmploymentType, UserResponse } from '../../types/erp';
import { getLocalTodayIso } from '../../utils/date';
import { parseApiError } from '../../utils/format';
import { Button } from '../ui/Button';
import { FormField } from '../ui/FormField';
import { Modal } from '../ui/Modal';
import { useToast } from '../../context/toastContextValue';

interface UserFormModalProps {
  open: boolean;
  editing: UserResponse | null;
  onClose: () => void;
}

export function UserFormModal({ open, editing, onClose }: UserFormModalProps) {
  const { hasPermission, hasAnyPermission } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();

  const canManageRoles = hasPermission('ROLE_MANAGE');
  const canViewSalary = hasAnyPermission(['PAYROLL_READ', 'PAYROLL_MANAGE']);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [createForm, setCreateForm] = useState<CreateUserPayload>(() => ({
    employeeCode: '',
    fullName: '',
    email: '',
    password: '',
    phone: '',
    designation: '',
    departmentCode: '',
    branch: '',
    joiningDate: getLocalTodayIso(),
    employmentType: 'FULL_TIME',
    reportingManagerId: null,
    monthlySalary: 0,
    roles: ['ROLE_DEVELOPER'],
  }));

  const [editForm, setEditForm] = useState<UpdateUserPayload>(() =>
    editing
      ? {
          fullName: editing.fullName,
          phone: editing.phone || '',
          designation: editing.designation || '',
          departmentCode: editing.departmentCode || '',
          branch: editing.branch || '',
          joiningDate: editing.joiningDate || '',
          exitDate: editing.exitDate || '',
          employmentType: editing.employmentType || 'FULL_TIME',
          reportingManagerId: editing.reportingManagerId ?? null,
          monthlySalary: editing.monthlySalary ?? 0,
          active: editing.active,
          locked: editing.locked,
          roles: editing.roles.length > 0 ? editing.roles : ['ROLE_DEVELOPER'],
        }
      : {
          fullName: '',
          phone: '',
          designation: '',
          departmentCode: '',
          branch: '',
          joiningDate: '',
          exitDate: '',
          employmentType: 'FULL_TIME',
          reportingManagerId: null,
          monthlySalary: 0,
          active: true,
          locked: false,
          roles: ['ROLE_DEVELOPER'],
        },
  );

  // Dedicated full-employee lookup for reporting managers — never tied to searched/paginated table
  const managersQuery = useAllPages(
    ['users', 'managers-all'],
    (p, s) => adminApi.listUsers({ page: p, size: s }),
    { enabled: open, staleTime: 120_000 },
  );

  const deptsQuery = useQuery({
    queryKey: ['admin', 'departments'],
    queryFn: adminApi.listDepartments,
    enabled: open,
    staleTime: 300_000,
  });

  const rolesQuery = useQuery({
    queryKey: ['admin', 'roles'],
    queryFn: adminApi.listRoles,
    enabled: open && canManageRoles,
    staleTime: 300_000,
  });

  const availableRoles: string[] = rolesQuery.data?.map((r) => r.name) || [...SYSTEM_ROLES];

  const createMutation = useMutation({
    mutationFn: adminApi.createUser,
    onSuccess: () => {
      showToast('Employee onboarded successfully', 'success');
      setFieldErrors({});
      qc.invalidateQueries({ queryKey: ['admin', 'users'] });
      qc.invalidateQueries({ queryKey: ['users'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      onClose();
    },
    onError: (err) => {
      const parsed = parseApiError(err);
      if (parsed.fieldErrors) setFieldErrors(parsed.fieldErrors);
      showToast(parsed.message, 'error');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: UpdateUserPayload }) =>
      adminApi.updateUser(id, payload),
    onSuccess: () => {
      showToast('Employee updated', 'success');
      setFieldErrors({});
      qc.invalidateQueries({ queryKey: ['admin', 'users'] });
      qc.invalidateQueries({ queryKey: ['users'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      onClose();
    },
    onError: (err) => {
      const parsed = parseApiError(err);
      if (parsed.fieldErrors) setFieldErrors(parsed.fieldErrors);
      showToast(parsed.message, 'error');
    },
  });

  const toggleRole = (roleName: string, current: string[], setter: (next: string[]) => void) => {
    if (current.includes(roleName)) {
      if (current.length === 1) return;
      setter(current.filter((r) => r !== roleName));
    } else {
      setter([...current, roleName]);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? `Edit Employee (${editing.employeeCode})` : 'Onboard New Employee'}
      size="lg"
    >
      {!editing ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setFieldErrors({});
            createMutation.mutate({
              ...createForm,
              employeeCode: createForm.employeeCode.trim().toUpperCase(),
              fullName: createForm.fullName.trim(),
              email: createForm.email.trim(),
              departmentCode: createForm.departmentCode || undefined,
              joiningDate: createForm.joiningDate || undefined,
              reportingManagerId: createForm.reportingManagerId || undefined,
              monthlySalary: canViewSalary ? Number(createForm.monthlySalary) || 0 : undefined,
            });
          }}
          className="grid gap-4 sm:grid-cols-2"
        >
          <FormField label="Employee Code" required error={fieldErrors.employeeCode}>
            <input
              required
              maxLength={30}
              value={createForm.employeeCode}
              onChange={(e) => setCreateForm({ ...createForm, employeeCode: e.target.value })}
              placeholder="EMP-002"
              className="input-field font-mono uppercase"
            />
          </FormField>
          <FormField label="Full Name" required error={fieldErrors.fullName}>
            <input
              required
              maxLength={120}
              value={createForm.fullName}
              onChange={(e) => setCreateForm({ ...createForm, fullName: e.target.value })}
              className="input-field"
            />
          </FormField>
          <FormField label="Email" required error={fieldErrors.email}>
            <input
              type="email"
              required
              value={createForm.email}
              onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
              className="input-field"
            />
          </FormField>
          <FormField
            label="Temporary Password (8–64)"
            required
            error={fieldErrors.password}
          >
            <input
              type="password"
              required
              minLength={8}
              maxLength={64}
              value={createForm.password}
              onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
              className="input-field"
            />
          </FormField>
          <FormField label="Phone" error={fieldErrors.phone}>
            <input
              maxLength={20}
              value={createForm.phone}
              onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
              className="input-field"
            />
          </FormField>
          <FormField label="Designation" error={fieldErrors.designation}>
            <input
              maxLength={100}
              value={createForm.designation}
              onChange={(e) => setCreateForm({ ...createForm, designation: e.target.value })}
              className="input-field"
            />
          </FormField>
          <FormField label="Department" error={fieldErrors.departmentCode}>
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
          </FormField>
          <FormField label="Branch / Location" error={fieldErrors.branch}>
            <input
              maxLength={80}
              value={createForm.branch || ''}
              onChange={(e) => setCreateForm({ ...createForm, branch: e.target.value })}
              placeholder="e.g. Mumbai, Pune, Remote"
              className="input-field"
            />
          </FormField>
          <FormField label="Employment Type" error={fieldErrors.employmentType}>
            <select
              value={createForm.employmentType || 'FULL_TIME'}
              onChange={(e) =>
                setCreateForm({
                  ...createForm,
                  employmentType: e.target.value as EmploymentType,
                })
              }
              className="input-field"
            >
              {EMPLOYMENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t.replace('_', ' ')}
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="Joining Date" error={fieldErrors.joiningDate}>
            <input
              type="date"
              value={createForm.joiningDate || ''}
              onChange={(e) => setCreateForm({ ...createForm, joiningDate: e.target.value })}
              className="input-field"
            />
          </FormField>
          <FormField label="Reporting Manager" error={fieldErrors.reportingManagerId}>
            <select
              value={createForm.reportingManagerId || ''}
              disabled={managersQuery.isLoading}
              onChange={(e) =>
                setCreateForm({
                  ...createForm,
                  reportingManagerId: e.target.value ? Number(e.target.value) : null,
                })
              }
              className="input-field"
            >
              <option value="">{managersQuery.isLoading ? 'Loading managers...' : 'None'}</option>
              {managersQuery.data
                ?.filter((m) => m.active)
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.employeeCode} — {m.fullName}
                  </option>
                ))}
            </select>
          </FormField>
          {canViewSalary && (
            <FormField
              label="Monthly Gross Salary (INR)"
              error={fieldErrors.monthlySalary}
              className="sm:col-span-2"
            >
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
            </FormField>
          )}
          <FormField label="Roles (at least 1)" required error={fieldErrors.roles} className="sm:col-span-2">
            <div className="flex flex-wrap gap-2">
              {availableRoles.map((r) => (
                <label
                  key={r}
                  className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200"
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
          </FormField>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button type="button" variant="secondary" onClick={onClose}>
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
            setFieldErrors({});
            if (
              editForm.joiningDate &&
              editForm.exitDate &&
              editForm.exitDate < editForm.joiningDate
            ) {
              setFieldErrors({ exitDate: 'Exit date cannot be earlier than joining date' });
              return;
            }
            updateMutation.mutate({
              id: editing.id,
              payload: {
                ...editForm,
                fullName: editForm.fullName.trim(),
                departmentCode: editForm.departmentCode || undefined,
                branch: editForm.branch?.trim() || undefined,
                joiningDate: editForm.joiningDate || undefined,
                exitDate: editForm.exitDate || undefined,
                reportingManagerId: editForm.reportingManagerId || undefined,
                monthlySalary: canViewSalary ? Number(editForm.monthlySalary) || 0 : undefined,
              },
            });
          }}
          className="grid gap-4 sm:grid-cols-2"
        >
          <FormField label="Full Name" required error={fieldErrors.fullName}>
            <input
              required
              maxLength={120}
              value={editForm.fullName}
              onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
              className="input-field"
            />
          </FormField>
          <FormField label="Phone" error={fieldErrors.phone}>
            <input
              maxLength={20}
              value={editForm.phone}
              onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
              className="input-field"
            />
          </FormField>
          <FormField label="Designation" error={fieldErrors.designation}>
            <input
              maxLength={100}
              value={editForm.designation}
              onChange={(e) => setEditForm({ ...editForm, designation: e.target.value })}
              className="input-field"
            />
          </FormField>
          <FormField label="Department" error={fieldErrors.departmentCode}>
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
          </FormField>
          <FormField label="Branch / Location" error={fieldErrors.branch}>
            <input
              maxLength={80}
              value={editForm.branch || ''}
              onChange={(e) => setEditForm({ ...editForm, branch: e.target.value })}
              placeholder="e.g. Mumbai, Pune, Remote"
              className="input-field"
            />
          </FormField>
          <FormField label="Employment Type" error={fieldErrors.employmentType}>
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
          </FormField>
          <FormField label="Reporting Manager" error={fieldErrors.reportingManagerId}>
            <select
              value={editForm.reportingManagerId || ''}
              disabled={managersQuery.isLoading}
              onChange={(e) =>
                setEditForm({
                  ...editForm,
                  reportingManagerId: e.target.value ? Number(e.target.value) : null,
                })
              }
              className="input-field"
            >
              <option value="">{managersQuery.isLoading ? 'Loading managers...' : 'None'}</option>
              {managersQuery.data
                ?.filter((m) => m.active && m.id !== editing.id)
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.employeeCode} — {m.fullName}
                  </option>
                ))}
            </select>
          </FormField>
          <FormField label="Joining Date" error={fieldErrors.joiningDate}>
            <input
              type="date"
              value={editForm.joiningDate || ''}
              onChange={(e) => setEditForm({ ...editForm, joiningDate: e.target.value })}
              className="input-field"
            />
          </FormField>
          <FormField label="Exit / Relieving Date" error={fieldErrors.exitDate}>
            <input
              type="date"
              value={editForm.exitDate || ''}
              onChange={(e) => setEditForm({ ...editForm, exitDate: e.target.value })}
              className="input-field"
            />
          </FormField>
          {canViewSalary && (
            <FormField
              label="Monthly Gross Salary (INR)"
              error={fieldErrors.monthlySalary}
              className="sm:col-span-2"
            >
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
            </FormField>
          )}
          <div className="flex gap-6 text-slate-700 dark:text-slate-200 sm:col-span-2">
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
          <FormField label="Roles (at least 1)" required error={fieldErrors.roles} className="sm:col-span-2">
            <div className="flex flex-wrap gap-2">
              {availableRoles.map((r) => (
                <label
                  key={r}
                  className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200"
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
          </FormField>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
