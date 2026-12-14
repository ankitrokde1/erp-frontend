import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Eye, IndianRupee, Pencil, Plus, Search, Send, Trash2, XCircle } from 'lucide-react';
import { invoicesApi, type CreateInvoicePayload, type InvoiceLineItemPayload } from '../api/invoices.api';
import { projectsApi } from '../api/projects.api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { FilterMenu, type FilterFieldConfig } from '../components/ui/FilterMenu';
import { Modal } from '../components/ui/Modal';
import { Pagination } from '../components/ui/Pagination';
import { Spinner } from '../components/ui/Spinner';
import type { InvoiceResponse, InvoiceStatus } from '../types/erp';
import { formatCurrency, formatDate, formatDateTime, parseApiError } from '../utils/format';

const INVOICE_STATUSES: InvoiceStatus[] = [
  'DRAFT',
  'ISSUED',
  'PARTIALLY_PAID',
  'PAID',
  'OVERDUE',
  'CANCELLED',
];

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

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<InvoiceResponse | null>(null);
  const [form, setForm] = useState<CreateInvoicePayload>({
    projectId: 0,
    issueDate: new Date().toISOString().slice(0, 10),
    dueDate: new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10),
    gstRate: 18,
    notes: '',
    items: [{ description: '', quantity: 1, unitPrice: 0 }],
  });

  const [detailId, setDetailId] = useState<number | null>(null);
  const [payAmount, setPayAmount] = useState<number>(0);
  const [payRef, setPayRef] = useState('');

  const listQuery = useQuery({
    queryKey: ['invoices', { page, status, search }],
    queryFn: () =>
      invoicesApi.list({
        page,
        size: 20,
        status: status || undefined,
        search: search.trim() || undefined,
      }),
  });

  const projectsQuery = useQuery({
    queryKey: ['projects', 'for-invoices'],
    queryFn: () => projectsApi.list({ page: 0, size: 100 }),
    enabled: canReadProjects,
  });

  const filteredInvoices = (listQuery.data?.content || []).filter((inv) => {
    if (projectFilter && inv.projectId !== projectFilter) return false;
    return true;
  });

  const formProjectInvoicesQuery = useQuery({
    queryKey: ['invoices', 'by-project', form.projectId],
    queryFn: () => invoicesApi.listByProject(form.projectId, { page: 0, size: 100 }),
    enabled: formOpen && form.projectId > 0,
  });

  const detailQuery = useQuery({
    queryKey: ['invoices', 'detail', detailId],
    queryFn: () => invoicesApi.getById(detailId!),
    enabled: detailId !== null,
  });

  const detailProjectId = detailQuery.data?.projectId || 0;
  const detailProjectInvoicesQuery = useQuery({
    queryKey: ['invoices', 'by-project', detailProjectId],
    queryFn: () => invoicesApi.listByProject(detailProjectId, { page: 0, size: 100 }),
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
      setFormOpen(false);
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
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
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const paymentMutation = useMutation({
    mutationFn: ({ id, amountPaid, paymentReference }: { id: number; amountPaid: number; paymentReference?: string }) =>
      invoicesApi.recordPayment(id, { amountPaid, paymentReference }),
    onSuccess: () => {
      showToast('Payment recorded', 'success');
      qc.invalidateQueries({ queryKey: ['invoices'] });
      qc.invalidateQueries({ queryKey: ['projects'] });
      setPayAmount(0);
      setPayRef('');
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const openCreate = () => {
    setEditing(null);
    setForm({
      projectId: projectsQuery.data?.content[0]?.id || 0,
      issueDate: new Date().toISOString().slice(0, 10),
      dueDate: new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10),
      gstRate: 18,
      notes: '',
      items: [{ description: '', quantity: 1, unitPrice: 0 }],
    });
    setFormOpen(true);
  };

  const openEdit = (inv: InvoiceResponse) => {
    setEditing(inv);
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

  const selectedProject = projectsQuery.data?.content.find((p) => p.id === form.projectId);
  const alreadyInvoiced = (formProjectInvoicesQuery.data?.content || [])
    .filter((inv) => inv.status !== 'CANCELLED' && inv.id !== editing?.id)
    .reduce((sum, inv) => sum + inv.totalAmount, 0);
  const selectedProjectBudget = selectedProject?.budgetAmount ?? 0;
  const hasProjectBudgetCap = !!selectedProject && selectedProjectBudget > 0;
  const remainingInvoiceBudget = hasProjectBudgetCap
    ? Math.max(0, selectedProjectBudget - alreadyInvoiced)
    : Infinity;
  const exceedsProjectBudget = hasProjectBudgetCap && previewTotal > remainingInvoiceBudget + 0.001;

  const invDetail = detailQuery.data;
  const detailProject = projectsQuery.data?.content.find((p) => p.id === invDetail?.projectId);
  const alreadyPaidOnProject = (detailProjectInvoicesQuery.data?.content || [])
    .filter((inv) => inv.status !== 'CANCELLED')
    .reduce((sum, inv) => sum + inv.amountPaid, 0);
  const detailProjectBudget = detailProject?.budgetAmount ?? 0;
  const hasDetailBudgetCap = !!detailProject && detailProjectBudget > 0;
  const remainingPaymentBudget = hasDetailBudgetCap
    ? Math.max(0, detailProjectBudget - alreadyPaidOnProject)
    : Infinity;
  const maxAllowedPayment = invDetail
    ? Math.min(invDetail.balanceDue, remainingPaymentBudget)
    : 0;
  const exceedsPaymentBudget = hasDetailBudgetCap && payAmount > remainingPaymentBudget + 0.001;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Invoices & Billing</h1>
          <p className="text-sm text-slate-500">Create GST draft invoices, issue to clients, record payments, and download PDFs.</p>
        </div>
        {canManage && (
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            New Draft Invoice
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search invoice number, client, project..."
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
              options: INVOICE_STATUSES.map((s) => ({ value: s, label: s.replace(/_/g, ' ') })),
            },
            ...(canReadProjects
              ? [
                  {
                    key: 'projectId',
                    label: 'Project',
                    options: (projectsQuery.data?.content || []).map((p) => ({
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
                    <th className="px-4 py-3">Invoice #</th>
                    <th className="px-4 py-3">Client / Project</th>
                    <th className="px-4 py-3">Dates</th>
                    <th className="px-4 py-3">Total / Paid</th>
                    <th className="px-4 py-3">Balance Due</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredInvoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono font-semibold text-brand-700">{inv.invoiceNumber}</td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{inv.clientName}</div>
                        <div className="text-xs text-slate-500">
                          {inv.projectCode} — {inv.projectName}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        <div>Issue: {formatDate(inv.issueDate)}</div>
                        <div>Due: {formatDate(inv.dueDate)}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">
                          {formatCurrency(inv.totalAmount, inv.currency)}
                        </div>
                        <div className="text-xs text-emerald-700">
                          Paid: {formatCurrency(inv.amountPaid, inv.currency)}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">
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
                            onClick={() => {
                              setDetailId(inv.id);
                              setPayAmount(inv.balanceDue);
                            }}
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                          {canManage && inv.status === 'DRAFT' && (
                            <Button variant="ghost" size="sm" title="Edit Draft" onClick={() => openEdit(inv)}>
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            title="Download PDF"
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
                  ))}
                  {filteredInvoices.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                        No invoices found.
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
            if (invalidInvoiceAmount) {
              showToast('Invoice total and line item prices must be greater than 0', 'error');
              return;
            }
            saveMutation.mutate(form);
          }}
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="label-text">Project *</label>
              {canReadProjects ? (
                <select
                  required
                  value={form.projectId || ''}
                  onChange={(e) => setForm({ ...form, projectId: Number(e.target.value) })}
                  className="input-field"
                >
                  <option value="">Select project...</option>
                  {projectsQuery.data?.content.map((p) => (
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
            </div>
            <div>
              <label className="label-text">Issue Date *</label>
              <input
                type="date"
                required
                value={form.issueDate}
                onChange={(e) => setForm({ ...form, issueDate: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Due Date *</label>
              <input
                type="date"
                required
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className="input-field"
              />
            </div>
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
            {form.items.map((item, idx) => (
              <div key={idx} className="grid items-center gap-2 sm:grid-cols-12">
                <input
                  required
                  placeholder="Item description"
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
                      className="text-rose-600"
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
            <div>
              <label className="label-text">GST Rate (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={form.gstRate ?? 18}
                onChange={(e) => setForm({ ...form, gstRate: Number(e.target.value) })}
                className="input-field"
              />
            </div>
            <div className="rounded-xl bg-slate-50 p-3 text-right text-sm">
              {selectedProject && selectedProjectBudget > 0 && (
                <div className="mb-1.5 space-y-0.5 border-b border-slate-200 pb-1.5 text-xs text-slate-600">
                  <div>
                    Project Budget: <strong>{formatCurrency(selectedProjectBudget, selectedProject.currency)}</strong>
                  </div>
                  <div>
                    Already Invoiced: <strong>{formatCurrency(alreadyInvoiced, selectedProject.currency)}</strong> • Remaining:{' '}
                    <strong className={remainingInvoiceBudget <= 0 ? 'text-rose-700' : 'text-emerald-700'}>
                      {formatCurrency(remainingInvoiceBudget, selectedProject.currency)}
                    </strong>
                  </div>
                </div>
              )}
              <div className="text-slate-600">Subtotal: {formatCurrency(previewSubtotal, selectedProject?.currency)}</div>
              <div className="text-slate-600">
                GST ({form.gstRate ?? 18}%): {formatCurrency(previewGst, selectedProject?.currency)}
              </div>
              <div className={`font-bold ${exceedsProjectBudget || invalidInvoiceAmount ? 'text-rose-700' : 'text-slate-900'}`}>
                Total: {formatCurrency(previewTotal, selectedProject?.currency)}
              </div>
              {invalidInvoiceAmount && (
                <div className="mt-1 text-xs font-semibold text-rose-600">
                  Invoice amount and each item unit price must be greater than 0.
                </div>
              )}
              {exceedsProjectBudget && (
                <div className="mt-1 text-xs font-semibold text-rose-600">
                  Exceeds remaining project budget ({formatCurrency(remainingInvoiceBudget, selectedProject!.currency)})
                </div>
              )}
            </div>
          </div>

          <div>
            <label className="label-text">Notes</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="input-field"
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMutation.isPending || exceedsProjectBudget || invalidInvoiceAmount}>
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
        {detailQuery.isLoading || !invDetail ? (
          <Spinner />
        ) : (
          <div className="space-y-5 text-sm">
            <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl bg-slate-50 p-4">
              <div>
                <div className="font-bold text-slate-900">{invDetail.clientName}</div>
                <div className="text-xs text-slate-500">
                  GSTIN: {invDetail.clientGstTaxId || '—'} • Project: {invDetail.projectCode}
                </div>
                <div className="mt-1 text-xs text-slate-600">
                  Issue: {formatDate(invDetail.issueDate)} • Due: {formatDate(invDetail.dueDate)}
                </div>
              </div>
              <div className="text-right">
                <Badge value={invDetail.status} />
                <div className="mt-2 text-lg font-bold text-slate-900">
                  {formatCurrency(invDetail.totalAmount, invDetail.currency)}
                </div>
                <div className="text-xs text-slate-500">
                  Balance Due: <strong>{formatCurrency(invDetail.balanceDue, invDetail.currency)}</strong>
                </div>
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-2">Description</th>
                    <th className="px-3 py-2 text-right">Qty</th>
                    <th className="px-3 py-2 text-right">Unit Price</th>
                    <th className="px-3 py-2 text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invDetail.items.map((it) => (
                    <tr key={it.id}>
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
                <Button size="sm" onClick={() => issueMutation.mutate(invDetail.id)}>
                  <Send className="h-3.5 w-3.5" />
                  Issue Invoice
                </Button>
              )}
              {canManage &&
                invDetail.status !== 'PAID' &&
                invDetail.status !== 'PARTIALLY_PAID' &&
                invDetail.status !== 'CANCELLED' && (
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => {
                      if (window.confirm(`Cancel invoice ${invDetail.invoiceNumber}?`)) {
                        cancelMutation.mutate(invDetail.id);
                      }
                    }}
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
                    paymentMutation.mutate({
                      id: invDetail.id,
                      amountPaid: payAmount,
                      paymentReference: payRef || undefined,
                    });
                  }}
                  className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4"
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs font-bold uppercase text-emerald-800">
                    <div className="flex items-center gap-1.5">
                      <IndianRupee className="h-3.5 w-3.5" />
                      Record Payment
                    </div>
                    {hasDetailBudgetCap && (
                      <span className="font-normal normal-case text-slate-600">
                        Project Budget Remaining:{' '}
                        <strong className={remainingPaymentBudget <= 0 ? 'text-rose-700' : 'text-emerald-800'}>
                          {formatCurrency(remainingPaymentBudget, invDetail.currency)}
                        </strong>
                      </span>
                    )}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <input
                      type="number"
                      required
                      min="0.01"
                      max={maxAllowedPayment}
                      step="0.01"
                      value={payAmount}
                      onChange={(e) => setPayAmount(Number(e.target.value))}
                      placeholder="Amount"
                      className="input-field"
                    />
                    <input
                      value={payRef}
                      onChange={(e) => setPayRef(e.target.value)}
                      placeholder="UTR / Reference (optional)"
                      className="input-field"
                    />
                    <Button type="submit" disabled={paymentMutation.isPending || exceedsPaymentBudget || maxAllowedPayment <= 0}>
                      {paymentMutation.isPending ? 'Recording...' : 'Record Payment'}
                    </Button>
                  </div>
                  {exceedsPaymentBudget && (
                    <div className="mt-2 text-xs font-semibold text-rose-700">
                      Payment exceeds remaining project budget ({formatCurrency(remainingPaymentBudget, invDetail.currency)}).
                    </div>
                  )}
                </form>
              )}

            {/* Payment History */}
            <div>
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                Payment History
              </h4>
              {paymentsQuery.isLoading ? (
                <Spinner label="Loading payments..." />
              ) : paymentsQuery.data && paymentsQuery.data.length > 0 ? (
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {paymentsQuery.data.map((pm) => (
                    <div key={pm.id} className="flex items-center justify-between px-3 py-2 text-xs">
                      <div>
                        <span className="font-semibold text-slate-900">
                          {formatCurrency(pm.amountPaid, invDetail.currency)}
                        </span>
                        {pm.paymentReference && (
                          <span className="ml-2 font-mono text-slate-500">Ref: {pm.paymentReference}</span>
                        )}
                      </div>
                      <div className="text-slate-500">
                        {pm.recordedBy} • {formatDateTime(pm.paidAt)}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500">No payments recorded yet.</p>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
