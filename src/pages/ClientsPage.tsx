import { useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { clientsApi } from '../api/clients.api';
import { ClientFormModal } from '../components/clients/ClientFormModal';
import { CLIENT_STATUSES, formatEnumLabel } from '../constants/enums';
import { useAuth } from '../context/authContextValue';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorAlert } from '../components/ui/ErrorAlert';
import { FilterMenu } from '../components/ui/FilterMenu';
import { PageHeader } from '../components/ui/PageHeader';
import { Pagination } from '../components/ui/Pagination';
import { SkeletonTable } from '../components/ui/Skeleton';
import { useToast } from '../context/toastContextValue';
import { Toolbar } from '../components/ui/Toolbar';
import type { ClientResponse, ClientStatus } from '../types/erp';
import { parseApiError } from '../utils/format';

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
  const debouncedSearch = useDebouncedValue(search, 300);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ClientResponse | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ClientResponse | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['clients', { page, status, search: debouncedSearch }],
    queryFn: () =>
      clientsApi.list({
        page,
        size: 20,
        status: status || undefined,
        search: debouncedSearch.trim() || undefined,
      }),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => clientsApi.remove(id),
    onSuccess: () => {
      showToast('Client deleted', 'success');
      qc.invalidateQueries({ queryKey: ['clients'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      setDeleteTarget(null);
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (c: ClientResponse) => {
    setEditing(c);
    setModalOpen(true);
  };

  const filtered = (data?.content || []).filter(
    (c) => !industryFilter || c.industry === industryFilter,
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Clients"
        subtitle="Manage client companies, GST details, and primary contacts."
        actions={
          canManage && (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Add Client
            </Button>
          )
        }
      />

      <Toolbar
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(0);
        }}
        searchPlaceholder="Search by code, company, contact..."
        rightSlot={
          <FilterMenu
            fields={[
              {
                key: 'status',
                label: 'Status',
                options: CLIENT_STATUSES.map((s) => ({ value: s, label: formatEnumLabel(s) })),
              },
              {
                key: 'industry',
                label: 'Industry',
                pageOnly: true,
                options: Array.from(
                  new Set(
                    (data?.content || []).map((c) => c.industry).filter((x): x is string => !!x),
                  ),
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
        }
      />

      {isError ? (
        <ErrorAlert error={error} title="Failed to load clients" onRetry={() => refetch()} />
      ) : (
        <div className="surface-card overflow-hidden">
          {isLoading ? (
            <SkeletonTable rows={6} columns={canManage || isSuperAdmin ? 6 : 5} />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="table-head">
                    <tr>
                      <th className="px-4 py-3">Code</th>
                      <th className="px-4 py-3">Company</th>
                      <th className="px-4 py-3">GST / Tax ID</th>
                      <th className="px-4 py-3">Contact</th>
                      <th className="px-4 py-3">Status</th>
                      {(canManage || isSuperAdmin) && (
                        <th className="px-4 py-3 text-right">Actions</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="table-divide">
                    {filtered.length === 0 ? (
                      <tr>
                        <td colSpan={canManage || isSuperAdmin ? 6 : 5}>
                          <EmptyState message="No clients found." />
                        </td>
                      </tr>
                    ) : (
                      filtered.map((c) => (
                        <tr key={c.id} className="table-row-hover">
                          <td className="px-4 py-3 font-mono font-semibold text-slate-900 dark:text-slate-100">
                            {c.clientCode}
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              {c.companyName}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              {c.industry || '—'}
                            </div>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-700 dark:text-slate-300">
                            {c.gstTaxId || '—'}
                          </td>
                          <td className="px-4 py-3">
                            <div className="text-slate-900 dark:text-slate-100">
                              {c.contactPerson}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              {c.contactEmail}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <Badge value={c.status} />
                          </td>
                          {(canManage || isSuperAdmin) && (
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-1">
                                {canManage && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    title="Edit client"
                                    aria-label={`Edit client ${c.companyName}`}
                                    onClick={() => openEdit(c)}
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </Button>
                                )}
                                {isSuperAdmin && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    title="Delete client"
                                    aria-label={`Delete client ${c.companyName}`}
                                    disabled={deleteMutation.isPending}
                                    className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/60 dark:hover:text-rose-300"
                                    onClick={() => setDeleteTarget(c)}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                )}
                              </div>
                            </td>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <Pagination page={data?.page} onPageChange={setPage} />
            </>
          )}
        </div>
      )}

      {modalOpen && (
        <ClientFormModal
          key={editing ? `edit-${editing.id}` : 'create-client'}
          open={modalOpen}
          editing={editing}
          onClose={() => {
            setModalOpen(false);
            setEditing(null);
          }}
        />
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        title="Delete Client"
        message={`Are you sure you want to delete client ${deleteTarget?.companyName || ''}?`}
        confirmLabel="Delete Client"
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
