import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { clientsApi, type ClientPayload } from '../../api/clients.api';
import { CLIENT_STATUSES, formatEnumLabel } from '../../constants/enums';
import type { ClientResponse, ClientStatus } from '../../types/erp';
import { parseApiError } from '../../utils/format';
import { Button } from '../ui/Button';
import { FormField } from '../ui/FormField';
import { Modal } from '../ui/Modal';
import { useToast } from '../../context/toastContextValue';

interface ClientFormModalProps {
  open: boolean;
  editing: ClientResponse | null;
  onClose: () => void;
}

export function ClientFormModal({ open, editing, onClose }: ClientFormModalProps) {
  const { showToast } = useToast();
  const qc = useQueryClient();

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [form, setForm] = useState<ClientPayload>(() => ({
    clientCode: editing?.clientCode ?? '',
    companyName: editing?.companyName ?? '',
    industry: editing?.industry ?? '',
    gstTaxId: editing?.gstTaxId ?? '',
    contactPerson: editing?.contactPerson ?? '',
    contactEmail: editing?.contactEmail ?? '',
    contactPhone: editing?.contactPhone ?? '',
    billingAddress: editing?.billingAddress ?? '',
    status: editing?.status ?? 'ACTIVE',
    showOnPortfolio: editing?.showOnPortfolio ?? false,
    logoUrl: editing?.logoUrl ?? '',
    websiteUrl: editing?.websiteUrl ?? '',
    displayOrder: editing?.displayOrder ?? 0,
  }));

  const saveMutation = useMutation({
    mutationFn: (payload: ClientPayload) =>
      editing ? clientsApi.update(editing.id, payload) : clientsApi.create(payload),
    onSuccess: () => {
      showToast(editing ? 'Client updated' : 'Client onboarded', 'success');
      qc.invalidateQueries({ queryKey: ['clients'] });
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!form.clientCode.trim()) errs.clientCode = 'Client code is required';
    if (!form.companyName.trim()) errs.companyName = 'Company name is required';
    if (!form.contactPerson.trim()) errs.contactPerson = 'Contact person is required';
    if (!form.contactEmail.trim()) errs.contactEmail = 'Contact email is required';
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      showToast(Object.values(errs)[0], 'error');
      return;
    }
    setFieldErrors({});
    saveMutation.mutate({
      ...form,
      logoUrl: form.logoUrl?.trim() || undefined,
      websiteUrl: form.websiteUrl?.trim() || undefined,
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? `Edit Client (${editing.clientCode})` : 'Add Client'}
      size="lg"
    >
      <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
        <FormField label="Client Code" required error={fieldErrors.clientCode}>
          <input
            required
            maxLength={30}
            disabled={!!editing}
            value={form.clientCode}
            onChange={(e) => setForm({ ...form, clientCode: e.target.value })}
            placeholder="CLT-001"
            className="input-field font-mono uppercase"
          />
        </FormField>
        <FormField label="Company Name" required error={fieldErrors.companyName}>
          <input
            required
            maxLength={150}
            value={form.companyName}
            onChange={(e) => setForm({ ...form, companyName: e.target.value })}
            className="input-field"
          />
        </FormField>
        <FormField label="Industry" error={fieldErrors.industry}>
          <input
            maxLength={80}
            value={form.industry}
            onChange={(e) => setForm({ ...form, industry: e.target.value })}
            className="input-field"
          />
        </FormField>
        <FormField label="GST / Tax ID" error={fieldErrors.gstTaxId}>
          <input
            maxLength={40}
            value={form.gstTaxId}
            onChange={(e) => setForm({ ...form, gstTaxId: e.target.value })}
            className="input-field font-mono uppercase"
          />
        </FormField>
        <FormField label="Contact Person" required error={fieldErrors.contactPerson}>
          <input
            required
            maxLength={100}
            value={form.contactPerson}
            onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
            className="input-field"
          />
        </FormField>
        <FormField label="Contact Email" required error={fieldErrors.contactEmail}>
          <input
            type="email"
            required
            maxLength={150}
            value={form.contactEmail}
            onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
            className="input-field"
          />
        </FormField>
        <FormField label="Contact Phone" error={fieldErrors.contactPhone}>
          <input
            maxLength={20}
            value={form.contactPhone}
            onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
            className="input-field"
          />
        </FormField>
        <FormField label="Status" error={fieldErrors.status}>
          <select
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value as ClientStatus })}
            className="input-field"
          >
            {CLIENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {formatEnumLabel(s)}
              </option>
            ))}
          </select>
        </FormField>
        <FormField
          label="Billing Address"
          error={fieldErrors.billingAddress}
          className="sm:col-span-2"
        >
          <textarea
            rows={2}
            maxLength={300}
            value={form.billingAddress}
            onChange={(e) => setForm({ ...form, billingAddress: e.target.value })}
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
            Feature on Public Portfolio Website (`showOnPortfolio`)
          </label>

          {form.showOnPortfolio && (
            <div className="grid gap-3 sm:grid-cols-3">
              <FormField label="Website URL" error={fieldErrors.websiteUrl}>
                <input
                  type="url"
                  maxLength={300}
                  value={form.websiteUrl || ''}
                  onChange={(e) => setForm({ ...form, websiteUrl: e.target.value })}
                  placeholder="https://client.com"
                  className="input-field"
                />
              </FormField>
              <FormField label="Logo URL" error={fieldErrors.logoUrl}>
                <input
                  type="url"
                  maxLength={500}
                  value={form.logoUrl || ''}
                  onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                  placeholder="https://.../logo.png"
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
            </div>
          )}
        </div>
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saveMutation.isPending}>
            {saveMutation.isPending ? 'Saving...' : editing ? 'Save Changes' : 'Add Client'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
