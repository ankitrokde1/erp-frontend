import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Search } from 'lucide-react';
import { adminApi, type RolePayload } from '../../api/admin.api';
import { useToast } from '../../components/ui/Toast';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { FilterMenu } from '../../components/ui/FilterMenu';
import { Modal } from '../../components/ui/Modal';
import { Spinner } from '../../components/ui/Spinner';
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
      qc.invalidateQueries({ queryKey: ['admin', 'roles'] });
      setModalOpen(false);
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', description: '', permissions: [] });
    setModalOpen(true);
  };

  const openEdit = (r: RoleResponse) => {
    setEditing(r);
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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Roles & Permissions</h1>
          <p className="text-sm text-slate-500">Create custom RBAC roles and configure fine-grained permission mappings.</p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Create Custom Role
        </Button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search role name, description, or permission..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-field pl-9"
          />
        </div>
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
      </div>

      {rolesQuery.isLoading ? (
        <Spinner />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {rolesQuery.data
            ?.filter((r) => {
              if (roleTypeFilter === 'SYSTEM' && !r.systemRole) return false;
              if (roleTypeFilter === 'CUSTOM' && r.systemRole) return false;
              if (permissionFilter && !r.permissions.includes(permissionFilter)) return false;
              if (search.trim()) {
                const q = search.trim().toLowerCase();
                const hay = `${r.name} ${r.description || ''} ${r.permissions.join(' ')}`.toLowerCase();
                if (!hay.includes(q)) return false;
              }
              return true;
            })
            .map((r) => (
            <div key={r.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-mono text-base font-bold text-slate-900">{r.name}</h3>
                    {r.systemRole && <Badge value="ACTIVE" label="System" />}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{r.description || '—'}</p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => openEdit(r)}>
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {r.permissions.map((p) => (
                  <span
                    key={p}
                    className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700"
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
            if (form.permissions.length === 0) {
              showToast('Select at least one permission', 'error');
              return;
            }
            saveMutation.mutate(form);
          }}
          className="space-y-4"
        >
          <div>
            <label className="label-text">Role Name *</label>
            <input
              required
              disabled={!!editing}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="ROLE_TECH_LEAD"
              className="input-field font-mono uppercase"
            />
          </div>
          <div>
            <label className="label-text">Description</label>
            <input
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Permissions *</label>
            {permsQuery.isLoading ? (
              <Spinner label="Loading permissions..." />
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {permsQuery.data?.map((p) => (
                  <label
                    key={p.id}
                    className="flex cursor-pointer items-start gap-2 rounded-xl border border-slate-200 p-2.5 text-xs hover:bg-slate-50"
                  >
                    <input
                      type="checkbox"
                      checked={form.permissions.includes(p.name)}
                      onChange={() => togglePerm(p.name)}
                      className="mt-0.5"
                    />
                    <div>
                      <div className="font-mono font-bold text-slate-900">{p.name}</div>
                      <div className="text-slate-500">
                        {p.module} — {p.description}
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            )}
          </div>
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
