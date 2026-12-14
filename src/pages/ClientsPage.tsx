import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { clientsApi, type ClientPayload } from '../api/clients.api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { FilterMenu } from '../components/ui/FilterMenu';
import { Modal } from '../components/ui/Modal';
import { Pagination } from '../components/ui/Pagination';
import { Spinner } from '../components/ui/Spinner';
import type { ClientResponse, ClientStatus } from '../types/erp';
import { parseApiError } from '../utils/format';

const STATUSES: ClientStatus[] = ['PROSPECT', 'ACTIVE', 'ON_HOLD', 'INACTIVE'];

const EMPTY_FORM: ClientPayload = {
  clientCode: '',
  companyName: '',
  industry: '',
  gstTaxId: '',
  contactPerson: '',
  contactEmail: '',
  contactPhone: '',
  billingAddress: '',
  status: 'ACTIVE',
};

export function ClientsPage() {
  const { hasPermission, hasRole } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();

  const canManage = hasPermission('CLIENT_MANAGE');
  const isSuperAdmin = hasRole('ROLE_SUPER_ADMIN');

  const [page, setPage] = useState(0);
  const [status, setStatus] = useState<ClientStatus | ''>('');
  const [industryFilter, setIndustryFilter] = useState('');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ClientResponse | null>(null);
  const [form, setForm] = useState<ClientPayload>(EMPTY_FORM);

  const { data, isLoading } = useQuery({
    queryKey: ['clients', { page, status, search }],
    queryFn: () =>
      clientsApi.list({
        page,
        size: 20,
        status: status || undefined,
        search: search.trim() || undefined,
      }),
  });

  const saveMutation = useMutation({
    mutationFn: (payload: ClientPayload) =>
      editing ? clientsApi.update(editing.id, payload) : clientsApi.create(payload),
    onSuccess: () => {
      showToast(editing ? 'Client updated' : 'Client onboarded', 'success');
      qc.invalidateQueries({ queryKey: ['clients'] });
      setModalOpen(false);
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => clientsApi.remove(id),
    onSuccess: () => {
      showToast('Client deleted', 'success');
      qc.invalidateQueries({ queryKey: ['clients'] });
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (c: ClientResponse) => {
    setEditing(c);
    setForm({
      clientCode: c.clientCode,
      companyName: c.companyName,
      industry: c.industry || '',
      gstTaxId: c.gstTaxId || '',
      contactPerson: c.contactPerson,
      contactEmail: c.contactEmail,
      contactPhone: c.contactPhone || '',
      billingAddress: c.billingAddress || '',
      status: c.status,
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveMutation.mutate(form);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Clients</h1>
          <p className="text-sm text-slate-500">Manage client companies, GST details, and primary contacts.</p>
        </div>
        {canManage && (
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Add Client
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search by code, company, contact..."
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
              options: STATUSES.map((s) => ({ value: s, label: s.replace(/_/g, ' ') })),
            },
            {
              key: 'industry',
              label: 'Industry',
              options: Array.from(
                new Set((data?.content || []).map((c) => c.industry).filter((x): x is string => !!x)),
              ).map((ind) => ({ value: ind, label: ind })),
            },
          ]}
          values={{
            ...(status ? { status } : {}),
            ...(industryFilter ? { industry: industryFilter } : {}),
          }}
          onApply={(next) => {
            setStatus((next.status as ClientStatus) || '');
            setIndustryFilter(next.industry || '');
            setPage(0);
          }}
        />
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {isLoading ? (
          <Spinner />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Company</th>
                    <th className="px-4 py-3">GST / Tax ID</th>
                    <th className="px-4 py-3">Contact</th>
                    <th className="px-4 py-3">Status</th>
                    {(canManage || isSuperAdmin) && <th className="px-4 py-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(() => {
                    const filtered = (data?.content || []).filter(
                      (c) => !industryFilter || c.industry === industryFilter,
                    );
                    if (filtered.length === 0) {
                      return (
                        <tr>
                          <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                            No clients found.
                          </td>
                        </tr>
                      );
                    }
                    return filtered.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono font-semibold text-slate-900">{c.clientCode}</td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{c.companyName}</div>
                        <div className="text-xs text-slate-500">{c.industry || '—'}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-700">{c.gstTaxId || '—'}</td>
                      <td className="px-4 py-3">
                        <div className="text-slate-900">{c.contactPerson}</div>
                        <div className="text-xs text-slate-500">{c.contactEmail}</div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge value={c.status} />
                      </td>
                      {(canManage || isSuperAdmin) && (
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            {canManage && (
                              <Button variant="ghost" size="sm" onClick={() => openEdit(c)}>
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                            )}
                            {isSuperAdmin && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                                onClick={() => {
                                  if (window.confirm(`Delete client ${c.companyName}?`)) {
                                    deleteMutation.mutate(c.id);
                                  }
                                }}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                    ));
                  })()}
                </tbody>
              </table>
            </div>
            <Pagination page={data?.page} onPageChange={setPage} />
          </>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Client (${editing.clientCode})` : 'Onboard New Client'}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label-text">Client Code *</label>
            <input
              required
              maxLength={30}
              disabled={!!editing}
              value={form.clientCode}
              onChange={(e) => setForm({ ...form, clientCode: e.target.value })}
              placeholder="CLI-001"
              className="input-field font-mono uppercase"
            />
          </div>
          <div>
            <label className="label-text">Company Name *</label>
            <input
              required
              maxLength={150}
              value={form.companyName}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Industry</label>
            <input
              value={form.industry}
              onChange={(e) => setForm({ ...form, industry: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">GST / Tax ID</label>
            <input
              value={form.gstTaxId}
              onChange={(e) => setForm({ ...form, gstTaxId: e.target.value })}
              className="input-field font-mono"
            />
          </div>
          <div>
            <label className="label-text">Contact Person *</label>
            <input
              required
              value={form.contactPerson}
              onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Contact Email *</label>
            <input
              type="email"
              required
              value={form.contactEmail}
              onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Contact Phone</label>
            <input
              value={form.contactPhone}
              onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as ClientStatus })}
              className="input-field"
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="label-text">Billing Address</label>
            <textarea
              rows={2}
              value={form.billingAddress}
              onChange={(e) => setForm({ ...form, billingAddress: e.target.value })}
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : editing ? 'Save Changes' : 'Create Client'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
