import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus } from 'lucide-react';
import { adminApi, type RolePayload } from '../../api/admin.api';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { FilterMenu } from '../../components/ui/FilterMenu';
import { FormField } from '../../components/ui/FormField';
import { Modal } from '../../components/ui/Modal';
import { PageHeader } from '../../components/ui/PageHeader';
import { SkeletonKpiGrid } from '../../components/ui/Skeleton';
import { Spinner } from '../../components/ui/Spinner';
import { useToast } from '../../context/toastContextValue';
import { Toolbar } from '../../components/ui/Toolbar';
import type { RoleResponse } from '../../types/erp';
import { parseApiError } from '../../utils/format';

export function RolesPage() {
  const { showToast } = useToast();
  const qc = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<RoleResponse | null>(null);
  const [search, setSearch] = useState('');
  const [roleTypeFilter, setRoleTypeFilter] = useState<'ALL' | 'SYSTEM' | 'CUSTOM'>('ALL');
  const [permissionFilter, setPermissionFilter] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [form, setForm] = useState<RolePayload>({
    name: '',
    description: '',
    permissions: [],
  });

  const rolesQuery = useQuery({
    queryKey: ['admin', 'roles'],
    queryFn: adminApi.listRoles,
  });

  const permsQuery = useQuery({
    queryKey: ['admin', 'permissions'],
    queryFn: adminApi.listPermissions,
  });

  const saveMutation = useMutation({
    mutationFn: (payload: RolePayload) =>
      editing ? adminApi.updateRole(editing.id, payload) : adminApi.createRole(payload),
    onSuccess: () => {
      showToast(editing ? 'Role updated' : 'Role created', 'success');
      setFieldErrors({});
      qc.invalidateQueries({ queryKey: ['admin', 'roles'] });
      setModalOpen(false);
    },
    onError: (err) => {
      const parsed = parseApiError(err);
      if (parsed.fieldErrors) setFieldErrors(parsed.fieldErrors);
      showToast(parsed.message, 'error');
    },
  });

  const openCreate = () => {
    setEditing(null);
    setFieldErrors({});
    setForm({ name: '', description: '', permissions: [] });
    setModalOpen(true);
  };

  const openEdit = (r: RoleResponse) => {
    setEditing(r);
    setFieldErrors({});
    setForm({
      name: r.name,
      description: r.description || '',
      permissions: r.permissions,
    });
    setModalOpen(true);
  };

  const togglePerm = (perm: string) => {
    setForm((prev) => ({
      ...prev,
      permissions: prev.permissions.includes(perm)
        ? prev.permissions.filter((p) => p !== perm)
        : [...prev.permissions, perm],
    }));
  };

  const filteredRoles = (rolesQuery.data || []).filter((r) => {
    if (roleTypeFilter === 'SYSTEM' && !r.systemRole) return false;
    if (roleTypeFilter === 'CUSTOM' && r.systemRole) return false;
    if (permissionFilter && !r.permissions.includes(permissionFilter)) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = `${r.name} ${r.description || ''} ${r.permissions.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Roles & Permissions"
        subtitle="Create custom RBAC roles and configure fine-grained permission mappings."
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Create Custom Role
          </Button>
        }
      />

      <Toolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search role name, description, or permission..."
        rightSlot={
          <FilterMenu
            fields={[
              {
                key: 'roleType',
                label: 'Role Type',
                options: [
                  { value: 'SYSTEM', label: 'System Roles' },
                  { value: 'CUSTOM', label: 'Custom Roles' },
                ],
              },
              {
                key: 'permission',
                label: 'Permission',
                options: (permsQuery.data || []).map((p) => ({ value: p.name, label: p.name })),
              },
            ]}
            values={{
              ...(roleTypeFilter !== 'ALL' ? { roleType: roleTypeFilter } : {}),
              ...(permissionFilter ? { permission: permissionFilter } : {}),
            }}
            onApply={(next) => {
              setRoleTypeFilter((next.roleType as 'SYSTEM' | 'CUSTOM') || 'ALL');
              setPermissionFilter(next.permission || '');
            }}
          />
        }
      />

      {rolesQuery.isError ? (
        <ErrorAlert
          error={rolesQuery.error}
          title="Failed to load roles"
          onRetry={() => rolesQuery.refetch()}
        />
      ) : rolesQuery.isLoading ? (
        <SkeletonKpiGrid count={4} />
      ) : filteredRoles.length === 0 ? (
        <div className="surface-card">
          <EmptyState message="No roles match the current filter." />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredRoles.map((r) => (
            <div key={r.id} className="surface-card p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-mono text-base font-bold text-slate-900 dark:text-white">
                      {r.name}
                    </h3>
                    {r.systemRole && <Badge value="ACTIVE" label="System" />}
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {r.description || '—'}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Edit ${r.name}`}
                  title="Edit role"
                  onClick={() => openEdit(r)}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {r.permissions.map((p) => (
                  <span
                    key={p}
                    className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  >
                    {p}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Role (${editing.name})` : 'Create Custom Role'}
        size="lg"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setFieldErrors({});
            if (!form.name.trim()) {
              setFieldErrors({ name: 'Role name is required' });
              return;
            }
            if (form.permissions.length === 0) {
              setFieldErrors({ permissions: 'Select at least one permission' });
              showToast('Select at least one permission', 'error');
              return;
            }
            saveMutation.mutate({
              ...form,
              name: form.name.trim().toUpperCase(),
              description: form.description?.trim() || undefined,
            });
          }}
          className="space-y-4"
        >
          <FormField label="Role Name" required error={fieldErrors.name}>
            <input
              required
              disabled={!!editing}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="ROLE_TECH_LEAD"
              className="input-field font-mono uppercase"
            />
          </FormField>
          <FormField label="Description" error={fieldErrors.description}>
            <input
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="input-field"
            />
          </FormField>
          <FormField label="Permissions" required error={fieldErrors.permissions}>
            {permsQuery.isLoading ? (
              <Spinner label="Loading permissions..." />
            ) : permsQuery.isError ? (
              <ErrorAlert
                error={permsQuery.error}
                title="Failed to load permissions"
                onRetry={() => permsQuery.refetch()}
              />
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {permsQuery.data?.map((p) => (
                  <label
                    key={p.id}
                    className="flex cursor-pointer items-start gap-2 rounded-xl border border-slate-200 p-2.5 text-xs hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800/60"
                  >
                    <input
                      type="checkbox"
                      checked={form.permissions.includes(p.name)}
                      onChange={() => togglePerm(p.name)}
                      className="mt-0.5"
                    />
                    <div>
                      <div className="font-mono font-bold text-slate-900 dark:text-white">
                        {p.name}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400">
                        {p.module} — {p.description}
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            )}
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : editing ? 'Update Role' : 'Create Role'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
