import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '../../api/admin.api';
import { clientsApi } from '../../api/clients.api';
import { projectsApi, type ProjectPayload } from '../../api/projects.api';
import { BILLING_TYPES, PROJECT_STATUSES, formatEnumLabel } from '../../constants/enums';
import { useAuth } from '../../context/authContextValue';
import { useAllPages } from '../../hooks/useAllPages';
import type { BillingType, ProjectResponse, ProjectStatus } from '../../types/erp';
import { parseApiError } from '../../utils/format';
import { Button } from '../ui/Button';
import { FormField } from '../ui/FormField';
import { Modal } from '../ui/Modal';
import { useToast } from '../../context/toastContextValue';

interface ProjectFormModalProps {
  open: boolean;
  editing: ProjectResponse | null;
  onClose: () => void;
}

export function ProjectFormModal({ open, editing, onClose }: ProjectFormModalProps) {
  const { hasPermission, user } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();

  const canReadClients = hasPermission('CLIENT_READ');
  const canReadUsers = hasPermission('USER_READ');

  const clientsQuery = useAllPages(
    ['clients', 'all-options'],
    (p, s) => clientsApi.list({ page: p, size: s }),
    { enabled: open && canReadClients, staleTime: 120_000 },
  );

  const usersQuery = useAllPages(
    ['users', 'project-managers-all'],
    (p, s) => adminApi.listUsers({ page: p, size: s }),
    { enabled: open && canReadUsers, staleTime: 120_000 },
  );

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [form, setForm] = useState<ProjectPayload>(() => ({
    projectCode: editing?.projectCode ?? '',
    name: editing?.name ?? '',
    description: editing?.description ?? '',
    clientId: editing?.clientId ?? clientsQuery.data?.[0]?.id ?? 0,
    projectManagerId: editing?.projectManagerId ?? user?.id ?? 0,
    billingType: editing?.billingType ?? 'FIXED_PRICE',
    budgetAmount: editing?.budgetAmount ?? 0,
    currency: editing?.currency ?? 'INR',
    startDate: editing?.startDate ?? '',
    targetEndDate: editing?.targetEndDate ?? '',
    status: editing?.status ?? 'PROPOSED',
    showOnPortfolio: editing?.showOnPortfolio ?? false,
    publicSummary: editing?.publicSummary ?? '',
    techStack: editing?.techStack ?? '',
    thumbnailUrl: editing?.thumbnailUrl ?? '',
    caseStudyUrl: editing?.caseStudyUrl ?? '',
    displayOrder: editing?.displayOrder ?? 0,
  }));

  const saveMutation = useMutation({
    mutationFn: (payload: ProjectPayload) =>
      editing ? projectsApi.update(editing.id, payload) : projectsApi.create(payload),
    onSuccess: () => {
      showToast(editing ? 'Project updated' : 'Project created', 'success');
      qc.invalidateQueries({ queryKey: ['projects'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      setFieldErrors({});
      onClose();
    },
    onError: (err) => {
      const parsed = parseApiError(err);
      if (parsed.fieldErrors) setFieldErrors(parsed.fieldErrors);
      showToast(parsed.message, 'error');
    },
  });

  const resolvedClientId = form.clientId || clientsQuery.data?.[0]?.id || 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!form.projectCode.trim()) errs.projectCode = 'Project code is required';
    if (!form.name.trim()) errs.name = 'Project name is required';
    if (!resolvedClientId) errs.clientId = 'Client is required';
    if (!form.projectManagerId) errs.projectManagerId = 'Project Manager is required';
    if ((form.budgetAmount ?? 0) < 0) errs.budgetAmount = 'Budget amount cannot be negative';
    if (form.startDate && form.targetEndDate && form.targetEndDate < form.startDate) {
      errs.targetEndDate = 'Target end date cannot be earlier than start date';
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      showToast(Object.values(errs)[0], 'error');
      return;
    }
    setFieldErrors({});
    saveMutation.mutate({
      ...form,
      clientId: resolvedClientId,
      startDate: form.startDate || undefined,
      targetEndDate: form.targetEndDate || undefined,
      publicSummary: form.publicSummary?.trim() || undefined,
      techStack: form.techStack?.trim() || undefined,
      thumbnailUrl: form.thumbnailUrl?.trim() || undefined,
      caseStudyUrl: form.caseStudyUrl?.trim() || undefined,
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? `Edit Project (${editing.projectCode})` : 'Create New Project'}
      size="lg"
    >
      <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
        <FormField label="Project Code" required error={fieldErrors.projectCode}>
          <input
            required
            maxLength={30}
            disabled={!!editing}
            value={form.projectCode}
            onChange={(e) => setForm({ ...form, projectCode: e.target.value })}
            placeholder="PRJ-001"
            className="input-field font-mono uppercase"
          />
        </FormField>
        <FormField label="Project Name" required error={fieldErrors.name}>
          <input
            required
            maxLength={150}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="input-field"
          />
        </FormField>

        <FormField label="Client" required error={fieldErrors.clientId}>
          {canReadClients ? (
            <select
              required
              disabled={!!editing}
              value={resolvedClientId || ''}
              onChange={(e) => setForm({ ...form, clientId: Number(e.target.value) })}
              className="input-field"
            >
              <option value="">Select client...</option>
              {clientsQuery.data?.map((c) => (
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
              value={resolvedClientId || ''}
              onChange={(e) => setForm({ ...form, clientId: Number(e.target.value) })}
              placeholder="Client ID"
              className="input-field"
            />
          )}
        </FormField>

        <FormField label="Project Manager" required error={fieldErrors.projectManagerId}>
          {canReadUsers ? (
            <select
              required
              value={form.projectManagerId || ''}
              onChange={(e) => setForm({ ...form, projectManagerId: Number(e.target.value) })}
              className="input-field"
            >
              <option value="">Select manager...</option>
              {(usersQuery.data || [])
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
        </FormField>

        <FormField label="Billing Type" error={fieldErrors.billingType}>
          <select
            value={form.billingType}
            onChange={(e) => setForm({ ...form, billingType: e.target.value as BillingType })}
            className="input-field"
          >
            {BILLING_TYPES.map((b) => (
              <option key={b} value={b}>
                {formatEnumLabel(b)}
              </option>
            ))}
          </select>
        </FormField>
        <FormField label="Status" error={fieldErrors.status}>
          <select
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value as ProjectStatus })}
            className="input-field"
          >
            {PROJECT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {formatEnumLabel(s)}
              </option>
            ))}
          </select>
        </FormField>

        <FormField label="Budget Amount" error={fieldErrors.budgetAmount}>
          <input
            type="number"
            min="0"
            step="0.01"
            value={form.budgetAmount ?? 0}
            onChange={(e) => setForm({ ...form, budgetAmount: Number(e.target.value) })}
            className="input-field"
          />
        </FormField>
        <FormField label="Currency" error={fieldErrors.currency}>
          <input
            disabled={!!editing}
            value={form.currency}
            onChange={(e) => setForm({ ...form, currency: e.target.value })}
            placeholder="INR"
            className="input-field uppercase"
          />
        </FormField>

        <FormField label="Start Date" error={fieldErrors.startDate}>
          <input
            type="date"
            value={form.startDate || ''}
            onChange={(e) => setForm({ ...form, startDate: e.target.value })}
            className="input-field"
          />
        </FormField>
        <FormField label="Target End Date" error={fieldErrors.targetEndDate}>
          <input
            type="date"
            value={form.targetEndDate || ''}
            onChange={(e) => setForm({ ...form, targetEndDate: e.target.value })}
            className="input-field"
          />
        </FormField>

        <FormField label="Description" error={fieldErrors.description} className="sm:col-span-2">
          <textarea
            rows={2}
            maxLength={1000}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="input-field"
          />
        </FormField>

        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:col-span-2">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800">
            <input
              type="checkbox"
              checked={Boolean(form.showOnPortfolio)}
              onChange={(e) => setForm({ ...form, showOnPortfolio: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-brand-600"
            />
            Showcase on Public Portfolio Website (`showOnPortfolio`)
          </label>

          {form.showOnPortfolio && (
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField
                label="Public Summary"
                error={fieldErrors.publicSummary}
                className="sm:col-span-2"
              >
                <textarea
                  rows={2}
                  maxLength={600}
                  value={form.publicSummary || ''}
                  onChange={(e) => setForm({ ...form, publicSummary: e.target.value })}
                  placeholder="Client-safe summary shown publicly (budgets & contacts stay hidden)"
                  className="input-field"
                />
              </FormField>
              <FormField label="Tech Stack (comma-separated)" error={fieldErrors.techStack}>
                <input
                  maxLength={300}
                  value={form.techStack || ''}
                  onChange={(e) => setForm({ ...form, techStack: e.target.value })}
                  placeholder="React, TypeScript, Spring Boot, MSSQL"
                  className="input-field"
                />
              </FormField>
              <FormField label="Display Order" error={fieldErrors.displayOrder}>
                <input
                  type="number"
                  min={0}
                  value={form.displayOrder ?? 0}
                  onChange={(e) => setForm({ ...form, displayOrder: Number(e.target.value) || 0 })}
                  className="input-field"
                />
              </FormField>
              <FormField label="Thumbnail URL" error={fieldErrors.thumbnailUrl}>
                <input
                  type="url"
                  maxLength={500}
                  value={form.thumbnailUrl || ''}
                  onChange={(e) => setForm({ ...form, thumbnailUrl: e.target.value })}
                  placeholder="https://.../cover.png"
                  className="input-field"
                />
              </FormField>
              <FormField label="Case Study URL" error={fieldErrors.caseStudyUrl}>
                <input
                  type="url"
                  maxLength={500}
                  value={form.caseStudyUrl || ''}
                  onChange={(e) => setForm({ ...form, caseStudyUrl: e.target.value })}
                  placeholder="https://..."
                  className="input-field"
                />
              </FormField>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 sm:col-span-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saveMutation.isPending}>
            {saveMutation.isPending ? 'Saving...' : editing ? 'Save Changes' : 'Create Project'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
