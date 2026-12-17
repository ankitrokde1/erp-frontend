import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus } from 'lucide-react';
import { adminApi, type DepartmentPayload } from '../../api/admin.api';
import { useAuth } from '../../context/authContextValue';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { FilterMenu } from '../../components/ui/FilterMenu';
import { FormField } from '../../components/ui/FormField';
import { Modal } from '../../components/ui/Modal';
import { PageHeader } from '../../components/ui/PageHeader';
import { SkeletonTable } from '../../components/ui/Skeleton';
import { useToast } from '../../context/toastContextValue';
import { Toolbar } from '../../components/ui/Toolbar';
import type { Department } from '../../types/erp';
import { parseApiError } from '../../utils/format';

export function DepartmentsPage() {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();

  const canManage = hasPermission('USER_MANAGE');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Department | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [form, setForm] = useState<DepartmentPayload>({
    code: '',
    name: '',
    description: '',
    active: true,
  });

  const deptsQuery = useQuery({
    queryKey: ['admin', 'departments'],
    queryFn: adminApi.listDepartments,
  });

  const saveMutation = useMutation({
    mutationFn: (payload: DepartmentPayload) =>
      editing
        ? adminApi.updateDepartment(editing.id, payload)
        : adminApi.createDepartment(payload),
    onSuccess: () => {
      showToast(editing ? 'Department updated' : 'Department created', 'success');
      setFieldErrors({});
      qc.invalidateQueries({ queryKey: ['admin', 'departments'] });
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
    setForm({ code: '', name: '', description: '', active: true });
    setModalOpen(true);
  };

  const openEdit = (d: Department) => {
    setEditing(d);
    setFieldErrors({});
    setForm({
      code: d.code,
      name: d.name,
      description: d.description || '',
      active: d.active,
    });
    setModalOpen(true);
  };

  const filteredDepts = (deptsQuery.data || []).filter((d) => {
    if (statusFilter === 'ACTIVE' && !d.active) return false;
    if (statusFilter === 'INACTIVE' && d.active) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = `${d.code} ${d.name} ${d.description || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Departments"
        subtitle="Manage organizational departments and active status."
        actions={
          canManage && (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              New Department
            </Button>
          )
        }
      />

      <Toolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search department code, name, description..."
        rightSlot={
          <FilterMenu
            fields={[
              {
                key: 'status',
                label: 'Status',
                options: [
                  { value: 'ACTIVE', label: 'Active' },
                  { value: 'INACTIVE', label: 'Inactive' },
                ],
              },
            ]}
            values={{
              ...(statusFilter !== 'ALL' ? { status: statusFilter } : {}),
            }}
            onApply={(next) => {
              setStatusFilter((next.status as 'ACTIVE' | 'INACTIVE') || 'ALL');
            }}
          />
        }
      />

      {deptsQuery.isError ? (
        <ErrorAlert
          error={deptsQuery.error}
          title="Failed to load departments"
          onRetry={() => deptsQuery.refetch()}
        />
      ) : deptsQuery.isLoading ? (
        <SkeletonTable rows={5} columns={canManage ? 5 : 4} />
      ) : (
        <div className="surface-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="table-head">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Status</th>
                  {canManage && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="table-divide">
                {filteredDepts.length === 0 ? (
                  <tr>
                    <td colSpan={canManage ? 5 : 4}>
                      <EmptyState message="No departments found." />
                    </td>
                  </tr>
                ) : (
                  filteredDepts.map((d) => (
                    <tr key={d.id} className="table-row-hover">
                      <td className="px-4 py-3 font-mono font-semibold text-slate-900 dark:text-white">
                        {d.code}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                        {d.name}
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-400">
                        {d.description || '—'}
                      </td>
                      <td className="px-4 py-3">
                        <Badge value={d.active ? 'ACTIVE' : 'INACTIVE'} />
                      </td>
                      {canManage && (
                        <td className="px-4 py-3 text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Edit ${d.name}`}
                            title="Edit department"
                            onClick={() => openEdit(d)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Department (${editing.code})` : 'Create Department'}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setFieldErrors({});
            saveMutation.mutate({
              ...form,
              code: form.code.trim().toUpperCase(),
              name: form.name.trim(),
              description: form.description?.trim() || undefined,
            });
          }}
          className="space-y-4"
        >
          <FormField label="Department Code" required error={fieldErrors.code}>
            <input
              required
              disabled={!!editing}
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              placeholder="ENG"
              className="input-field font-mono uppercase"
            />
          </FormField>
          <FormField label="Name" required error={fieldErrors.name}>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="input-field"
            />
          </FormField>
          <FormField label="Description" error={fieldErrors.description}>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="input-field"
            />
          </FormField>
          {editing && (
            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={form.active ?? true}
                onChange={(e) => setForm({ ...form, active: e.target.checked })}
              />
              Active
            </label>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : editing ? 'Update' : 'Create'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
