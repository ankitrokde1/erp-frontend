import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Download,
  Eye,
  IndianRupee,
  Pencil,
  Plus,
  Send,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  invoicesApi,
  type CreateInvoicePayload,
  type InvoiceLineItemPayload,
} from '../api/invoices.api';
import { projectsApi } from '../api/projects.api';
import { INVOICE_STATUSES, formatEnumLabel } from '../constants/enums';
import { useAuth } from '../context/authContextValue';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorAlert } from '../components/ui/ErrorAlert';
import { FilterMenu, type FilterFieldConfig } from '../components/ui/FilterMenu';
import { FormField } from '../components/ui/FormField';
import { Modal } from '../components/ui/Modal';
import { PageHeader } from '../components/ui/PageHeader';
import { Pagination } from '../components/ui/Pagination';
import { SkeletonBlock, SkeletonTable } from '../components/ui/Skeleton';
import { useToast } from '../context/toastContextValue';
import { Toolbar } from '../components/ui/Toolbar';
import type { InvoiceResponse, InvoiceStatus } from '../types/erp';
import { getLocalDaysFromNowIso, getLocalTodayIso } from '../utils/date';
import { formatCurrency, formatDate, formatDateTime, parseApiError } from '../utils/format';
import { fetchAllPages } from '../utils/pagination';

export function InvoicesPage() {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();

  const canManage = hasPermission('BILLING_MANAGE');
  const canReadProjects = hasPermission('PROJECT_READ');

  const [page, setPage] = useState(0);
  const [status, setStatus] = useState<InvoiceStatus | ''>('');
  const [projectFilter, setProjectFilter] = useState<number>(0);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 300);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<InvoiceResponse | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [form, setForm] = useState<CreateInvoicePayload>({
    projectId: 0,
    issueDate: getLocalTodayIso(),
    dueDate: getLocalDaysFromNowIso(15),
    gstRate: 18,
    notes: '',
    items: [{ description: '', quantity: 1, unitPrice: 0 }],
  });

  const [detailId, setDetailId] = useState<number | null>(null);
  const [cancelTarget, setCancelTarget] = useState<InvoiceResponse | null>(null);
  const [payAmountInput, setPayAmountInput] = useState<number | null>(null);
  const [payRef, setPayRef] = useState('');
  const [payFieldErrors, setPayFieldErrors] = useState<Record<string, string>>({});

  const listQuery = useQuery({
    queryKey: ['invoices', { page, status, search: debouncedSearch }],
    queryFn: () =>
      invoicesApi.list({
        page,
        size: 20,
        status: status || undefined,
        search: debouncedSearch.trim() || undefined,
      }),
  });

  const projectsQuery = useQuery({
    queryKey: ['projects', 'all-options'],
    queryFn: () => fetchAllPages((p, s) => projectsApi.list({ page: p, size: s })),
    enabled: canReadProjects,
  });

  const filteredInvoices = (listQuery.data?.content || []).filter((inv) => {
    if (projectFilter && inv.projectId !== projectFilter) return false;
    return true;
  });

  const formProjectInvoicesQuery = useQuery({
    queryKey: ['invoices', 'by-project-all', form.projectId],
    queryFn: () =>
      fetchAllPages((p, s) => invoicesApi.listByProject(form.projectId, { page: p, size: s })),
    enabled: formOpen && form.projectId > 0,
  });

  const detailQuery = useQuery({
    queryKey: ['invoices', 'detail', detailId],
    queryFn: () => invoicesApi.getById(detailId!),
    enabled: detailId !== null,
  });

  const detailProjectId = detailQuery.data?.projectId || 0;
  const detailProjectInvoicesQuery = useQuery({
    queryKey: ['invoices', 'by-project-all', detailProjectId],
    queryFn: () =>
      fetchAllPages((p, s) => invoicesApi.listByProject(detailProjectId, { page: p, size: s })),
    enabled: detailId !== null && detailProjectId > 0,
  });

  const paymentsQuery = useQuery({
    queryKey: ['invoices', 'payments', detailId],
    queryFn: () => invoicesApi.listPayments(detailId!),
    enabled: detailId !== null,
  });

  const saveMutation = useMutation({
    mutationFn: (payload: CreateInvoicePayload) =>
      editing ? invoicesApi.update(editing.id, payload) : invoicesApi.create(payload),
    onSuccess: () => {
      showToast(editing ? 'Draft invoice updated' : 'Draft invoice created', 'success');
      qc.invalidateQueries({ queryKey: ['invoices'] });
      qc.invalidateQueries({ queryKey: ['projects'] });
      setFieldErrors({});
      setFormOpen(false);
    },
    onError: (err) => {
      const parsed = parseApiError(err);
      if (parsed.fieldErrors) setFieldErrors(parsed.fieldErrors);
      showToast(parsed.message, 'error');
    },
  });

  const issueMutation = useMutation({
    mutationFn: invoicesApi.issue,
    onSuccess: () => {
      showToast('Invoice issued', 'success');
      qc.invalidateQueries({ queryKey: ['invoices'] });
      qc.invalidateQueries({ queryKey: ['projects'] });
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const cancelMutation = useMutation({
    mutationFn: invoicesApi.cancel,
    onSuccess: () => {
      showToast('Invoice cancelled', 'success');
      qc.invalidateQueries({ queryKey: ['invoices'] });
      qc.invalidateQueries({ queryKey: ['projects'] });
      setCancelTarget(null);
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const paymentMutation = useMutation({
    mutationFn: ({
      id,
      amountPaid,
      paymentReference,
    }: {
      id: number;
      amountPaid: number;
      paymentReference?: string;
    }) => invoicesApi.recordPayment(id, { amountPaid, paymentReference }),
    onSuccess: () => {
      showToast('Payment recorded', 'success');
      qc.invalidateQueries({ queryKey: ['invoices'] });
      qc.invalidateQueries({ queryKey: ['projects'] });
      setPayFieldErrors({});
      setPayAmountInput(null);
      setPayRef('');
    },
    onError: (err) => {
      const parsed = parseApiError(err);
      if (parsed.fieldErrors) setPayFieldErrors(parsed.fieldErrors);
      showToast(parsed.message, 'error');
    },
  });

  const openCreate = () => {
    setEditing(null);
    setFieldErrors({});
    setForm({
      projectId: projectsQuery.data?.[0]?.id || 0,
      issueDate: getLocalTodayIso(),
      dueDate: getLocalDaysFromNowIso(15),
      gstRate: 18,
      notes: '',
      items: [{ description: '', quantity: 1, unitPrice: 0 }],
    });
    setFormOpen(true);
  };

  const openEdit = (inv: InvoiceResponse) => {
    setEditing(inv);
    setFieldErrors({});
    setForm({
      projectId: inv.projectId,
      issueDate: inv.issueDate,
      dueDate: inv.dueDate,
      gstRate: inv.gstRate,
      notes: inv.notes || '',
      items: inv.items.map((it) => ({
        description: it.description,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
      })),
    });
    setFormOpen(true);
  };

  const updateItem = (idx: number, patch: Partial<InvoiceLineItemPayload>) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((it, i) => (i === idx ? { ...it, ...patch } : it)),
    }));
  };

  const previewSubtotal = form.items.reduce(
    (sum, it) => sum + (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0),
    0,
  );
  const previewGst = previewSubtotal * ((Number(form.gstRate) || 0) / 100);
  const previewTotal = previewSubtotal + previewGst;
  const invalidInvoiceAmount =
    previewTotal <= 0 ||
    form.items.some((it) => (Number(it.quantity) || 0) <= 0 || (Number(it.unitPrice) || 0) <= 0);
  const invalidInvoiceDates =
    !!form.issueDate && !!form.dueDate && form.dueDate < form.issueDate;

  const selectedProject = projectsQuery.data?.find((p) => p.id === form.projectId);
  const alreadyInvoiced = (formProjectInvoicesQuery.data || [])
    .filter((inv) => inv.status !== 'CANCELLED' && inv.id !== editing?.id)
    .reduce((sum, inv) => sum + inv.totalAmount, 0);
  const selectedProjectBudget = selectedProject?.budgetAmount ?? 0;
  const hasProjectBudgetCap = !!selectedProject && selectedProjectBudget > 0;
  const remainingInvoiceBudget = hasProjectBudgetCap
    ? Math.max(0, selectedProjectBudget - alreadyInvoiced)
    : Infinity;
  const exceedsProjectBudget = hasProjectBudgetCap && previewTotal > remainingInvoiceBudget + 0.001;

  const invDetail = detailQuery.data;
  const detailProject = projectsQuery.data?.find((p) => p.id === invDetail?.projectId);
  const alreadyPaidOnProject = (detailProjectInvoicesQuery.data || [])
    .filter((inv) => inv.status !== 'CANCELLED')
    .reduce((sum, inv) => sum + inv.amountPaid, 0);
  const detailProjectBudget = detailProject?.budgetAmount ?? 0;
  const hasDetailBudgetCap = !!detailProject && detailProjectBudget > 0;
  const remainingPaymentBudget = hasDetailBudgetCap
    ? Math.max(0, detailProjectBudget - alreadyPaidOnProject)
    : Infinity;
  const maxAllowedPayment = invDetail
    ? Math.max(0, Math.min(invDetail.balanceDue, remainingPaymentBudget))
    : 0;
  const payAmount =
    payAmountInput !== null ? payAmountInput : Number(maxAllowedPayment.toFixed(2));
  const exceedsPaymentBudget = hasDetailBudgetCap && payAmount > remainingPaymentBudget + 0.001;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Invoices & Billing"
        subtitle={
          canManage
            ? 'Create GST draft invoices, issue to clients, record payments, and download PDFs.'
            : 'Read-only billing overview: view invoice breakdowns, payment history, and download PDFs.'
        }
        actions={
          canManage ? (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              New Draft Invoice
            </Button>
          ) : (
            <span className="rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
              Read-Only Access
            </span>
          )
        }
      />

      <Toolbar
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(0);
        }}
        searchPlaceholder="Search invoice number, client, project..."
        rightSlot={
          <FilterMenu
            fields={[
              {
                key: 'status',
                label: 'Status',
                options: INVOICE_STATUSES.map((s) => ({ value: s, label: formatEnumLabel(s) })),
              },
              ...(canReadProjects
                ? [
                    {
                      key: 'projectId',
                      label: 'Project',
                      pageOnly: true,
                      options: (projectsQuery.data || []).map((p) => ({
                        value: String(p.id),
                        label: `${p.projectCode} — ${p.name}`,
                      })),
                    } satisfies FilterFieldConfig,
                  ]
                : []),
            ]}
            values={{
              ...(status ? { status } : {}),
              ...(projectFilter ? { projectId: String(projectFilter) } : {}),
            }}
            onApply={(next) => {
              setStatus((next.status as InvoiceStatus) || '');
              setProjectFilter(Number(next.projectId) || 0);
              setPage(0);
            }}
          />
        }
      />

      {listQuery.isError ? (
        <ErrorAlert
          error={listQuery.error}
          title="Failed to load invoices"
          onRetry={() => listQuery.refetch()}
        />
      ) : (
        <div className="surface-card overflow-hidden">
          {listQuery.isLoading ? (
            <SkeletonTable rows={6} columns={7} />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="table-head">
                    <tr>
                      <th className="px-4 py-3">Invoice #</th>
                      <th className="px-4 py-3">Client / Project</th>
                      <th className="px-4 py-3">Dates</th>
                      <th className="px-4 py-3">Total / Paid</th>
                      <th className="px-4 py-3">Balance Due</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="table-divide">
                    {filteredInvoices.length === 0 ? (
                      <tr>
                        <td colSpan={7}>
                          <EmptyState message="No invoices found." />
                        </td>
                      </tr>
                    ) : (
                      filteredInvoices.map((inv) => (
                        <tr key={inv.id} className="table-row-hover">
                          <td className="px-4 py-3 font-mono font-semibold text-brand-700 dark:text-brand-400">
                            {inv.invoiceNumber}
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              {inv.clientName}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              {inv.projectCode} — {inv.projectName}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                            <div>Issue: {formatDate(inv.issueDate)}</div>
                            <div>Due: {formatDate(inv.dueDate)}</div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              {formatCurrency(inv.totalAmount, inv.currency)}
                            </div>
                            <div className="text-xs text-emerald-700 dark:text-emerald-400">
                              Paid: {formatCurrency(inv.amountPaid, inv.currency)}
                            </div>
                          </td>
                          <td className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">
                            {formatCurrency(inv.balanceDue, inv.currency)}
                          </td>
                          <td className="px-4 py-3">
                            <Badge value={inv.status} />
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                title="View Details & Payments"
                                aria-label={`View invoice ${inv.invoiceNumber}`}
                                onClick={() => {
                                  setPayRef('');
                                  setPayAmountInput(null);
                                  setPayFieldErrors({});
                                  setDetailId(inv.id);
                                }}
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </Button>
                              {canManage && inv.status === 'DRAFT' && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  title="Edit Draft"
                                  aria-label={`Edit draft invoice ${inv.invoiceNumber}`}
                                  onClick={() => openEdit(inv)}
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                              )}
                              <Button
                                variant="ghost"
                                size="sm"
                                title="Download PDF"
                                aria-label={`Download PDF for invoice ${inv.invoiceNumber}`}
                                onClick={() =>
                                  invoicesApi
                                    .downloadPdf(inv.id, inv.invoiceNumber)
                                    .catch((err) => showToast(parseApiError(err).message, 'error'))
                                }
                              >
                                <Download className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <Pagination page={listQuery.data?.page} onPageChange={setPage} />
            </>
          )}
        </div>
      )}

      {/* Create / Edit Draft Invoice Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Draft Invoice (${editing.invoiceNumber})` : 'Create Draft Invoice'}
        size="xl"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (invalidInvoiceDates) {
              setFieldErrors({ dueDate: 'Due date cannot be earlier than issue date' });
              showToast('Due date cannot be earlier than issue date', 'error');
              return;
            }
            if (invalidInvoiceAmount) {
              setFieldErrors({ items: 'Invoice total and line item prices must be greater than 0' });
              showToast('Invoice total and line item prices must be greater than 0', 'error');
              return;
            }
            setFieldErrors({});
            saveMutation.mutate(form);
          }}
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <FormField
              label="Project"
              required
              error={fieldErrors.projectId}
              className="sm:col-span-2"
            >
              {canReadProjects ? (
                <select
                  required
                  value={form.projectId || ''}
                  onChange={(e) => setForm({ ...form, projectId: Number(e.target.value) })}
                  className="input-field"
                >
                  <option value="">Select project...</option>
                  {projectsQuery.data?.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.projectCode} — {p.name} ({p.clientName})
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="number"
                  required
                  value={form.projectId || ''}
                  onChange={(e) => setForm({ ...form, projectId: Number(e.target.value) })}
                  placeholder="Project ID"
                  className="input-field"
                />
              )}
            </FormField>
            <FormField label="Issue Date" required error={fieldErrors.issueDate}>
              <input
                type="date"
                required
                value={form.issueDate}
                onChange={(e) => setForm({ ...form, issueDate: e.target.value })}
                className="input-field"
              />
            </FormField>
            <FormField label="Due Date" required error={fieldErrors.dueDate}>
              <input
                type="date"
                required
                min={form.issueDate || undefined}
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className="input-field"
              />
            </FormField>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="label-text mb-0">Line Items *</label>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    items: [...prev.items, { description: '', quantity: 1, unitPrice: 0 }],
                  }))
                }
              >
                <Plus className="h-3.5 w-3.5" />
                Add Item
              </Button>
            </div>
            {fieldErrors.items && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                {fieldErrors.items}
              </p>
            )}
            {form.items.map((item, idx) => (
              <div key={idx} className="grid items-center gap-2 sm:grid-cols-12">
                <input
                  required
                  placeholder="Item description"
                  aria-label={`Line item ${idx + 1} description`}
                  value={item.description}
                  onChange={(e) => updateItem(idx, { description: e.target.value })}
                  className="input-field sm:col-span-6"
                />
                <input
                  type="number"
                  required
                  min="0.01"
                  step="0.01"
                  placeholder="Qty"
                  aria-label={`Line item ${idx + 1} quantity`}
                  value={item.quantity}
                  onChange={(e) => updateItem(idx, { quantity: Number(e.target.value) })}
                  className="input-field sm:col-span-2"
                />
                <input
                  type="number"
                  required
                  min="0.01"
                  step="0.01"
                  placeholder="Unit Price"
                  aria-label={`Line item ${idx + 1} unit price`}
                  value={item.unitPrice}
                  onChange={(e) => updateItem(idx, { unitPrice: Number(e.target.value) })}
                  className="input-field sm:col-span-3"
                />
                <div className="text-right sm:col-span-1">
                  {form.items.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      title="Remove item"
                      aria-label={`Remove line item ${idx + 1}`}
                      className="text-rose-600 dark:text-rose-400"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          items: prev.items.filter((_, i) => i !== idx),
                        }))
                      }
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="GST Rate (%)" error={fieldErrors.gstRate}>
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={form.gstRate ?? 18}
                onChange={(e) => setForm({ ...form, gstRate: Number(e.target.value) })}
                className="input-field"
              />
            </FormField>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-right text-sm dark:border-slate-800 dark:bg-slate-800/50">
              {selectedProject && selectedProjectBudget > 0 && (
                <div className="mb-1.5 space-y-0.5 border-b border-slate-200 pb-1.5 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-400">
                  <div>
                    Project Budget:{' '}
                    <strong className="text-slate-900 dark:text-slate-100">
                      {formatCurrency(selectedProjectBudget, selectedProject.currency)}
                    </strong>
                  </div>
                  <div>
                    Already Invoiced:{' '}
                    <strong className="text-slate-900 dark:text-slate-100">
                      {formatCurrency(alreadyInvoiced, selectedProject.currency)}
                    </strong>{' '}
                    • Remaining:{' '}
                    <strong
                      className={
                        remainingInvoiceBudget <= 0
                          ? 'text-rose-700 dark:text-rose-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                      }
                    >
                      {formatCurrency(remainingInvoiceBudget, selectedProject.currency)}
                    </strong>
                  </div>
                </div>
              )}
              <div className="text-slate-600 dark:text-slate-400">
                Subtotal: {formatCurrency(previewSubtotal, selectedProject?.currency)}
              </div>
              <div className="text-slate-600 dark:text-slate-400">
                GST ({form.gstRate ?? 18}%): {formatCurrency(previewGst, selectedProject?.currency)}
              </div>
              <div
                className={`font-bold ${
                  exceedsProjectBudget || invalidInvoiceAmount
                    ? 'text-rose-700 dark:text-rose-400'
                    : 'text-slate-900 dark:text-slate-100'
                }`}
              >
                Total: {formatCurrency(previewTotal, selectedProject?.currency)}
              </div>
              {invalidInvoiceAmount && (
                <div className="mt-1 text-xs font-semibold text-rose-600 dark:text-rose-400">
                  Invoice amount and each item unit price must be greater than 0.
                </div>
              )}
              {invalidInvoiceDates && (
                <div className="mt-1 text-xs font-semibold text-rose-600 dark:text-rose-400">
                  Due date cannot be earlier than issue date.
                </div>
              )}
              {exceedsProjectBudget && (
                <div className="mt-1 text-xs font-semibold text-rose-600 dark:text-rose-400">
                  Exceeds remaining project budget (
                  {formatCurrency(remainingInvoiceBudget, selectedProject!.currency)})
                </div>
              )}
            </div>
          </div>

          <FormField label="Notes" error={fieldErrors.notes}>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="input-field"
            />
          </FormField>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={
                saveMutation.isPending ||
                exceedsProjectBudget ||
                invalidInvoiceAmount ||
                invalidInvoiceDates
              }
            >
              {saveMutation.isPending ? 'Saving...' : editing ? 'Update Draft' : 'Create Draft'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Invoice Detail, Issue, Payments & Cancel Modal */}
      <Modal
        open={detailId !== null}
        onClose={() => setDetailId(null)}
        title={invDetail ? `Invoice ${invDetail.invoiceNumber}` : 'Invoice Details'}
        size="xl"
      >
        {detailQuery.isLoading ? (
          <div className="space-y-4">
            <SkeletonBlock className="h-24 w-full" />
            <SkeletonTable rows={3} columns={4} />
          </div>
        ) : detailQuery.isError || !invDetail ? (
          <ErrorAlert
            error={detailQuery.error}
            title="Unable to load invoice details"
            onRetry={() => detailQuery.refetch()}
          />
        ) : (
          <div className="space-y-5 text-sm">
            <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/50">
              <div>
                <div className="font-bold text-slate-900 dark:text-slate-100">
                  {invDetail.clientName}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  GSTIN: {invDetail.clientGstTaxId || '—'} • Project: {invDetail.projectCode}
                </div>
                <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Issue: {formatDate(invDetail.issueDate)} • Due: {formatDate(invDetail.dueDate)}
                </div>
              </div>
              <div className="text-right">
                <Badge value={invDetail.status} />
                <div className="mt-2 text-lg font-bold text-slate-900 dark:text-slate-100">
                  {formatCurrency(invDetail.totalAmount, invDetail.currency)}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Balance Due:{' '}
                  <strong className="text-slate-900 dark:text-slate-100">
                    {formatCurrency(invDetail.balanceDue, invDetail.currency)}
                  </strong>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="table-head">
                  <tr>
                    <th className="px-3 py-2">Description</th>
                    <th className="px-3 py-2 text-right">Qty</th>
                    <th className="px-3 py-2 text-right">Unit Price</th>
                    <th className="px-3 py-2 text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="table-divide">
                  {invDetail.items.map((it) => (
                    <tr key={it.id} className="text-slate-800 dark:text-slate-200">
                      <td className="px-3 py-2">{it.description}</td>
                      <td className="px-3 py-2 text-right font-mono">{it.quantity}</td>
                      <td className="px-3 py-2 text-right font-mono">
                        {formatCurrency(it.unitPrice, invDetail.currency)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-semibold">
                        {formatCurrency(it.lineTotal, invDetail.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Action buttons */}
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  invoicesApi
                    .downloadPdf(invDetail.id, invDetail.invoiceNumber)
                    .catch((err) => showToast(parseApiError(err).message, 'error'))
                }
              >
                <Download className="h-3.5 w-3.5" />
                Download PDF
              </Button>
              {canManage && invDetail.status === 'DRAFT' && (
                <Button
                  size="sm"
                  disabled={issueMutation.isPending || cancelMutation.isPending}
                  onClick={() => issueMutation.mutate(invDetail.id)}
                >
                  <Send className="h-3.5 w-3.5" />
                  {issueMutation.isPending ? 'Issuing...' : 'Issue Invoice'}
                </Button>
              )}
              {canManage &&
                invDetail.status !== 'PAID' &&
                invDetail.status !== 'PARTIALLY_PAID' &&
                invDetail.status !== 'CANCELLED' && (
                  <Button
                    variant="danger"
                    size="sm"
                    disabled={issueMutation.isPending || cancelMutation.isPending}
                    onClick={() => setCancelTarget(invDetail)}
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Cancel Invoice
                  </Button>
                )}
            </div>

            {/* Record Payment */}
            {canManage &&
              (invDetail.status === 'ISSUED' ||
                invDetail.status === 'PARTIALLY_PAID' ||
                invDetail.status === 'OVERDUE') && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setPayFieldErrors({});
                    paymentMutation.mutate({
                      id: invDetail.id,
                      amountPaid: payAmount,
                      paymentReference: payRef.trim() || undefined,
                    });
                  }}
                  className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/30"
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs font-bold uppercase text-emerald-800 dark:text-emerald-300">
                    <div className="flex items-center gap-1.5">
                      <IndianRupee className="h-3.5 w-3.5" />
                      Record Payment
                    </div>
                    {hasDetailBudgetCap && (
                      <span className="font-normal normal-case text-slate-600 dark:text-slate-400">
                        Project Budget Remaining:{' '}
                        <strong
                          className={
                            remainingPaymentBudget <= 0
                              ? 'text-rose-700 dark:text-rose-400'
                              : 'text-emerald-800 dark:text-emerald-300'
                          }
                        >
                          {formatCurrency(remainingPaymentBudget, invDetail.currency)}
                        </strong>
                      </span>
                    )}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <input
                        type="number"
                        required
                        min="0.01"
                        max={maxAllowedPayment}
                        step="0.01"
                        aria-label="Payment amount"
                        value={payAmount}
                        onChange={(e) => setPayAmountInput(Number(e.target.value))}
                        placeholder="Amount"
                        className="input-field"
                      />
                      {payFieldErrors.amountPaid && (
                        <p className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                          {payFieldErrors.amountPaid}
                        </p>
                      )}
                    </div>
                    <div>
                      <input
                        aria-label="Payment reference"
                        value={payRef}
                        onChange={(e) => setPayRef(e.target.value)}
                        placeholder="UTR / Reference (optional)"
                        className="input-field"
                      />
                      {payFieldErrors.paymentReference && (
                        <p className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                          {payFieldErrors.paymentReference}
                        </p>
                      )}
                    </div>
                    <Button
                      type="submit"
                      disabled={
                        paymentMutation.isPending ||
                        exceedsPaymentBudget ||
                        maxAllowedPayment <= 0 ||
                        payAmount <= 0
                      }
                    >
                      {paymentMutation.isPending ? 'Recording...' : 'Record Payment'}
                    </Button>
                  </div>
                  {exceedsPaymentBudget && (
                    <div className="mt-2 text-xs font-semibold text-rose-700 dark:text-rose-400">
                      Payment exceeds remaining project budget (
                      {formatCurrency(remainingPaymentBudget, invDetail.currency)}).
                    </div>
                  )}
                </form>
              )}

            {/* Payment History */}
            <div>
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Payment History
              </h4>
              {paymentsQuery.isLoading ? (
                <SkeletonBlock className="h-16 w-full" />
              ) : paymentsQuery.isError ? (
                <ErrorAlert
                  error={paymentsQuery.error}
                  title="Failed to load payments"
                  onRetry={() => paymentsQuery.refetch()}
                />
              ) : paymentsQuery.data && paymentsQuery.data.length > 0 ? (
                <div className="table-divide rounded-xl border border-slate-200 dark:border-slate-800">
                  {paymentsQuery.data.map((pm) => (
                    <div
                      key={pm.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {formatCurrency(pm.amountPaid, invDetail.currency)}
                        </span>
                        {pm.paymentReference && (
                          <span className="ml-2 font-mono text-slate-500 dark:text-slate-400">
                            Ref: {pm.paymentReference}
                          </span>
                        )}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400">
                        {pm.recordedBy} • {formatDateTime(pm.paidAt)}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No payments recorded yet.
                </p>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!cancelTarget}
        onClose={() => setCancelTarget(null)}
        onConfirm={() => cancelTarget && cancelMutation.mutate(cancelTarget.id)}
        title="Cancel Invoice"
        message={`Are you sure you want to cancel invoice ${cancelTarget?.invoiceNumber || ''}?`}
        confirmLabel="Cancel Invoice"
        loading={cancelMutation.isPending}
      />
    </div>
  );
}
