import { useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Globe, Pencil, Trash2, UserPlus } from 'lucide-react';
import { websiteLeadsApi, type ConvertLeadPayload } from '../api/websiteLeads.api';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorAlert } from '../components/ui/ErrorAlert';
import { FilterMenu } from '../components/ui/FilterMenu';
import { FormField } from '../components/ui/FormField';
import { Modal } from '../components/ui/Modal';
import { PageHeader } from '../components/ui/PageHeader';
import { Pagination } from '../components/ui/Pagination';
import { SkeletonTable } from '../components/ui/Skeleton';
import { Toolbar } from '../components/ui/Toolbar';
import { CLIENT_STATUSES, WEBSITE_LEAD_STATUSES, formatEnumLabel } from '../constants/enums';
import { useAuth } from '../context/authContextValue';
import { useToast } from '../context/toastContextValue';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import type { ClientStatus, WebsiteLeadResponse, WebsiteLeadStatus } from '../types/erp';
import { formatDateTime, parseApiError } from '../utils/format';

export function WebsiteLeadsPage() {
  const { hasPermission, hasRole } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();

  const canManage = hasPermission('CLIENT_MANAGE') || hasRole('ROLE_SUPER_ADMIN');

  const [page, setPage] = useState(0);
  const [statusFilter, setStatusFilter] = useState<WebsiteLeadStatus | ''>('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 250);

  const [editingLead, setEditingLead] = useState<WebsiteLeadResponse | null>(null);
  const [editStatus, setEditStatus] = useState<WebsiteLeadStatus>('NEW');
  const [editNotes, setEditNotes] = useState('');

  const [convertTarget, setConvertTarget] = useState<WebsiteLeadResponse | null>(null);
  const [convertForm, setConvertForm] = useState<ConvertLeadPayload>({
    clientCode: '',
    gstTaxId: '',
    billingAddress: '',
    status: 'ACTIVE',
    showOnPortfolio: false,
    websiteUrl: '',
    internalNotes: '',
  });

  const [deleteTarget, setDeleteTarget] = useState<WebsiteLeadResponse | null>(null);

  const leadsQuery = useQuery({
    queryKey: ['website-leads', { page, status: statusFilter, search: debouncedSearch }],
    queryFn: () =>
      websiteLeadsApi.list({
        status: statusFilter || undefined,
        search: debouncedSearch.trim() || undefined,
        page,
        size: 20,
      }),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });

  const updateMutation = useMutation({
    mutationFn: () =>
      websiteLeadsApi.update(editingLead!.id, {
        status: editStatus,
        internalNotes: editNotes.trim() || undefined,
      }),
    onSuccess: () => {
      showToast('Lead updated.', 'success');
      setEditingLead(null);
      void qc.invalidateQueries({ queryKey: ['website-leads'] });
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const convertMutation = useMutation({
    mutationFn: () =>
      websiteLeadsApi.convert(convertTarget!.id, {
        clientCode: convertForm.clientCode?.trim() || undefined,
        gstTaxId: convertForm.gstTaxId?.trim() || undefined,
        billingAddress: convertForm.billingAddress?.trim() || undefined,
        status: convertForm.status,
        showOnPortfolio: convertForm.showOnPortfolio,
        websiteUrl: convertForm.websiteUrl?.trim() || undefined,
        internalNotes: convertForm.internalNotes?.trim() || undefined,
      }),
    onSuccess: (converted) => {
      showToast(
        `Converted to client ${converted.convertedClientCode ?? ''}!`,
        'success',
      );
      setConvertTarget(null);
      void qc.invalidateQueries({ queryKey: ['website-leads'] });
      void qc.invalidateQueries({ queryKey: ['clients'] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => websiteLeadsApi.remove(id),
    onSuccess: () => {
      showToast('Website lead removed.', 'success');
      setDeleteTarget(null);
      void qc.invalidateQueries({ queryKey: ['website-leads'] });
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const rows = leadsQuery.data?.content ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Website Leads CRM"
        subtitle="Review incoming inquiries from the public portfolio website, add notes, or convert qualified leads into ERP clients."
        badge={
          <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">
            <Globe className="h-3.5 w-3.5" aria-hidden="true" />
            Portfolio Inbound
          </span>
        }
      />

      <Toolbar
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(0);
        }}
        searchPlaceholder="Search company, contact, reference code, email..."
        rightSlot={
          <FilterMenu
            fields={[
              {
                key: 'status',
                label: 'Lead Status',
                options: WEBSITE_LEAD_STATUSES.map((s) => ({ value: s, label: formatEnumLabel(s) })),
              },
            ]}
            values={{ ...(statusFilter ? { status: statusFilter } : {}) }}
            onApply={(next) => {
              setStatusFilter((next.status as WebsiteLeadStatus) || '');
              setPage(0);
            }}
          />
        }
      />

      {leadsQuery.isError ? (
        <ErrorAlert
          error={leadsQuery.error}
          title="Unable to load website leads"
          onRetry={() => void leadsQuery.refetch()}
        />
      ) : (
        <div className="surface-card overflow-hidden">
          {leadsQuery.isLoading ? (
            <SkeletonTable rows={6} columns={canManage ? 6 : 5} />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="table-head">
                    <tr>
                      <th className="px-4 py-3">Ref / Received</th>
                      <th className="px-4 py-3">Company &amp; Contact</th>
                      <th className="px-4 py-3">Inquiry Summary</th>
                      <th className="px-4 py-3">Status</th>
                      {canManage && <th className="px-4 py-3 text-right">Actions</th>}
                    </tr>
                  </thead>
                  <tbody className="table-divide">
                    {rows.length === 0 ? (
                      <tr>
                        <td colSpan={canManage ? 5 : 4}>
                          <EmptyState message="No website inquiries match your filters." />
                        </td>
                      </tr>
                    ) : (
                      rows.map((lead) => (
                        <tr key={lead.id} className="table-row-hover">
                          <td className="px-4 py-3 text-xs">
                            <div className="font-mono font-bold text-slate-900">
                              {lead.referenceCode}
                            </div>
                            <div className="text-slate-500">{formatDateTime(lead.createdAt)}</div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-semibold text-slate-900">{lead.companyName}</div>
                            <div className="text-xs text-slate-600">
                              {lead.contactPerson} • {lead.contactEmail}
                              {lead.contactPhone ? ` • ${lead.contactPhone}` : ''}
                            </div>
                            {lead.industry ? (
                              <span className="mt-1 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                                {lead.industry}
                              </span>
                            ) : null}
                          </td>
                          <td className="max-w-sm px-4 py-3 text-xs text-slate-700">
                            <p className="line-clamp-2">{lead.projectSummary}</p>
                            {lead.internalNotes ? (
                              <p className="mt-1 text-[11px] italic text-slate-500">
                                Note: {lead.internalNotes}
                              </p>
                            ) : null}
                          </td>
                          <td className="px-4 py-3">
                            <Badge value={lead.status} label={formatEnumLabel(lead.status)} />
                            {lead.convertedClientCode ? (
                              <div className="mt-1 inline-flex items-center gap-1 font-mono text-[11px] text-emerald-700">
                                <CheckCircle2 className="h-3 w-3" />
                                {lead.convertedClientCode}
                              </div>
                            ) : null}
                          </td>
                          {canManage && (
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex flex-wrap justify-end gap-1">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  aria-label={`Edit notes for ${lead.referenceCode}`}
                                  onClick={() => {
                                    setEditingLead(lead);
                                    setEditStatus(lead.status);
                                    setEditNotes(lead.internalNotes ?? '');
                                  }}
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                                {lead.status !== 'CONVERTED' && (
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    onClick={() => {
                                      setConvertTarget(lead);
                                      setConvertForm({
                                        clientCode: '',
                                        gstTaxId: '',
                                        billingAddress: '',
                                        status: 'ACTIVE',
                                        showOnPortfolio: false,
                                        websiteUrl: '',
                                        internalNotes: lead.internalNotes ?? '',
                                      });
                                    }}
                                  >
                                    <UserPlus className="h-3.5 w-3.5" />
                                    Convert
                                  </Button>
                                )}
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="text-rose-600 hover:bg-rose-50"
                                  aria-label={`Delete ${lead.referenceCode}`}
                                  onClick={() => setDeleteTarget(lead)}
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
              <Pagination page={leadsQuery.data?.page} onPageChange={setPage} />
            </>
          )}
        </div>
      )}

      {/* Update Status & Notes Modal */}
      <Modal
        open={Boolean(editingLead)}
        onClose={() => setEditingLead(null)}
        title={`Update Lead (${editingLead?.referenceCode ?? ''})`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateMutation.mutate();
          }}
          className="space-y-4"
        >
          <FormField label="Status">
            <select
              value={editStatus}
              onChange={(e) => setEditStatus(e.target.value as WebsiteLeadStatus)}
              className="input-field"
            >
              {WEBSITE_LEAD_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {formatEnumLabel(s)}
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="Internal Notes">
            <textarea
              rows={3}
              maxLength={1000}
              value={editNotes}
              onChange={(e) => setEditNotes(e.target.value)}
              className="input-field"
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setEditingLead(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? 'Saving...' : 'Save Update'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Convert Lead to ERP Client Modal */}
      <Modal
        open={Boolean(convertTarget)}
        onClose={() => setConvertTarget(null)}
        title={`Convert Lead to Client (${convertTarget?.companyName ?? ''})`}
        size="lg"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            convertMutation.mutate();
          }}
          className="grid gap-4 sm:grid-cols-2"
        >
          <FormField label="Client Code (optional — auto-generated if empty)">
            <input
              maxLength={30}
              value={convertForm.clientCode || ''}
              onChange={(e) => setConvertForm((f) => ({ ...f, clientCode: e.target.value }))}
              placeholder="CLI-900"
              className="input-field font-mono uppercase"
            />
          </FormField>
          <FormField label="Client Status">
            <select
              value={convertForm.status || 'ACTIVE'}
              onChange={(e) =>
                setConvertForm((f) => ({ ...f, status: e.target.value as ClientStatus }))
              }
              className="input-field"
            >
              {CLIENT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {formatEnumLabel(s)}
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="GST / Tax ID">
            <input
              maxLength={30}
              value={convertForm.gstTaxId || ''}
              onChange={(e) => setConvertForm((f) => ({ ...f, gstTaxId: e.target.value }))}
              className="input-field font-mono uppercase"
            />
          </FormField>
          <FormField label="Website URL">
            <input
              type="url"
              maxLength={300}
              value={convertForm.websiteUrl || ''}
              onChange={(e) => setConvertForm((f) => ({ ...f, websiteUrl: e.target.value }))}
              className="input-field"
            />
          </FormField>
          <FormField label="Billing Address" className="sm:col-span-2">
            <textarea
              rows={2}
              maxLength={500}
              value={convertForm.billingAddress || ''}
              onChange={(e) => setConvertForm((f) => ({ ...f, billingAddress: e.target.value }))}
              className="input-field"
            />
          </FormField>
          <FormField label="Conversion Notes" className="sm:col-span-2">
            <textarea
              rows={2}
              maxLength={1000}
              value={convertForm.internalNotes || ''}
              onChange={(e) => setConvertForm((f) => ({ ...f, internalNotes: e.target.value }))}
              className="input-field"
            />
          </FormField>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800 sm:col-span-2">
            <input
              type="checkbox"
              checked={Boolean(convertForm.showOnPortfolio)}
              onChange={(e) =>
                setConvertForm((f) => ({ ...f, showOnPortfolio: e.target.checked }))
              }
              className="h-4 w-4 rounded border-slate-300"
            />
            Show converted client on public portfolio (`showOnPortfolio`)
          </label>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button type="button" variant="secondary" onClick={() => setConvertTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={convertMutation.isPending}>
              {convertMutation.isPending ? 'Converting...' : 'Convert to Client'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        title="Delete Website Lead"
        message={`Delete inquiry ${deleteTarget?.referenceCode ?? ''} (${deleteTarget?.companyName ?? ''})?`}
        confirmLabel="Delete Lead"
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
