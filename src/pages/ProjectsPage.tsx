import { useState } from 'react';
import { Link } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import { clientsApi } from '../api/clients.api';
import { projectsApi } from '../api/projects.api';
import { ProjectFormModal } from '../components/projects/ProjectFormModal';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorAlert } from '../components/ui/ErrorAlert';
import { FilterMenu, type FilterFieldConfig } from '../components/ui/FilterMenu';
import { PageHeader } from '../components/ui/PageHeader';
import { Pagination } from '../components/ui/Pagination';
import { SkeletonTable } from '../components/ui/Skeleton';
import { useToast } from '../context/toastContextValue';
import { Toolbar } from '../components/ui/Toolbar';
import { BILLING_TYPES, PROJECT_STATUSES, formatEnumLabel } from '../constants/enums';
import { useAuth } from '../context/authContextValue';
import { useAllPages } from '../hooks/useAllPages';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import type { BillingType, ProjectResponse, ProjectStatus } from '../types/erp';
import { formatCurrency, formatDate, parseApiError } from '../utils/format';

export function ProjectsPage() {
  const { hasPermission, hasRole } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();

  const canManage = hasPermission('PROJECT_MANAGE');
  const canViewFinancials = canManage || hasPermission('BILLING_READ');
  const canReadClients = hasPermission('CLIENT_READ');
  const isSuperAdmin = hasRole('ROLE_SUPER_ADMIN');

  const [page, setPage] = useState(0);
  const [status, setStatus] = useState<ProjectStatus | ''>('');
  const [billingFilter, setBillingFilter] = useState<BillingType | ''>('');
  const [clientFilter, setClientFilter] = useState<number>(0);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 300);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProjectResponse | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProjectResponse | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['projects', { page, status, search: debouncedSearch }],
    queryFn: () =>
      projectsApi.list({
        page,
        size: 20,
        status: status || undefined,
        search: debouncedSearch.trim() || undefined,
      }),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });

  const clientsQuery = useAllPages(
    ['clients', 'all-options'],
    (p, s) => clientsApi.list({ page: p, size: s }),
    { enabled: canReadClients, staleTime: 120_000 },
  );

  const deleteMutation = useMutation({
    mutationFn: (id: number) => projectsApi.remove(id),
    onSuccess: () => {
      showToast('Project deleted', 'success');
      qc.invalidateQueries({ queryKey: ['projects'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      setDeleteTarget(null);
    },
    onError: (err) => showToast(parseApiError(err).message, 'error'),
  });

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (p: ProjectResponse) => {
    setEditing(p);
    setModalOpen(true);
  };

  const filtered = (data?.content || []).filter((p) => {
    if (billingFilter && p.billingType !== billingFilter) return false;
    if (clientFilter && p.clientId !== clientFilter) return false;
    return true;
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title={canViewFinancials ? 'Projects' : 'My Assigned Projects'}
        subtitle={
          canViewFinancials
            ? 'Track client projects, budgets, timelines, and click any project for tasks, hours, and billing.'
            : 'Projects where you have assigned tasks or project management responsibility.'
        }
        actions={
          canManage && (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              New Project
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
        searchPlaceholder="Search by project code or name..."
        rightSlot={
          <FilterMenu
            fields={[
              {
                key: 'status',
                label: 'Status',
                options: PROJECT_STATUSES.map((s) => ({ value: s, label: formatEnumLabel(s) })),
              },
              {
                key: 'billingType',
                label: 'Billing Type',
                pageOnly: true,
                options: BILLING_TYPES.map((b) => ({ value: b, label: formatEnumLabel(b) })),
              },
              ...(canReadClients
                ? [
                    {
                      key: 'clientId',
                      label: 'Client',
                      pageOnly: true,
                      options: (clientsQuery.data || []).map((c) => ({
                        value: String(c.id),
                        label: `${c.clientCode} — ${c.companyName}`,
                      })),
                    } satisfies FilterFieldConfig,
                  ]
                : []),
            ]}
            values={{
              ...(status ? { status } : {}),
              ...(billingFilter ? { billingType: billingFilter } : {}),
              ...(clientFilter ? { clientId: String(clientFilter) } : {}),
            }}
            onApply={(next) => {
              setStatus((next.status as ProjectStatus) || '');
              setBillingFilter((next.billingType as BillingType) || '');
              setClientFilter(Number(next.clientId) || 0);
              setPage(0);
            }}
          />
        }
      />

      {isError ? (
        <ErrorAlert error={error} title="Failed to load projects" onRetry={() => refetch()} />
      ) : (
        <div className="surface-card overflow-hidden">
          {isLoading ? (
            <SkeletonTable rows={6} columns={7} />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="table-head">
                    <tr>
                      <th className="px-4 py-3">Code</th>
                      <th className="px-4 py-3">Project &amp; Client</th>
                      <th className="px-4 py-3">Manager</th>
                      <th className="px-4 py-3">
                        {canViewFinancials ? 'Budget & Payments' : 'Billing Type'}
                      </th>
                      <th className="px-4 py-3">Timeline</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="table-divide">
                    {filtered.length === 0 ? (
                      <tr>
                        <td colSpan={7}>
                          <EmptyState message="No projects found." />
                        </td>
                      </tr>
                    ) : (
                      filtered.map((p) => {
                        const budget = p.budgetAmount ?? 0;
                        const paid = p.paidAmount ?? 0;
                        const invoiced = p.invoicedAmount ?? 0;
                        const hasBudget = canViewFinancials && budget > 0;
                        const remaining = hasBudget ? Math.max(0, budget - paid) : 0;
                        const paidPct = hasBudget
                          ? Math.min(100, Math.round((paid / budget) * 100))
                          : 0;
                        return (
                          <tr key={p.id} className="table-row-hover">
                            <td className="px-4 py-3 font-mono font-semibold text-brand-700 dark:text-brand-300">
                              <Link to={`/projects/${p.id}`} className="hover:underline">
                                {p.projectCode}
                              </Link>
                            </td>
                            <td className="px-4 py-3">
                              <Link
                                to={`/projects/${p.id}`}
                                className="font-semibold text-slate-900 hover:text-brand-700 hover:underline dark:text-slate-100 dark:hover:text-brand-300"
                              >
                                {p.name}
                              </Link>
                              <div className="text-xs text-slate-500 dark:text-slate-400">
                                {p.clientName}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                              {p.projectManagerName}
                            </td>
                            <td className="min-w-[180px] px-4 py-3">
                              {canViewFinancials ? (
                                <>
                                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                                    Budget: {formatCurrency(budget, p.currency)}
                                  </div>
                                  <div className="mt-0.5 text-xs text-emerald-700 dark:text-emerald-400">
                                    Paid: <strong>{formatCurrency(paid, p.currency)}</strong>
                                    {hasBudget && (
                                      <span className="text-slate-500 dark:text-slate-400">
                                        {' '}
                                        • Rem: {formatCurrency(remaining, p.currency)}
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                    Invoiced: {formatCurrency(invoiced, p.currency)} •{' '}
                                    {formatEnumLabel(p.billingType)}
                                  </div>
                                  {hasBudget && (
                                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                                      <div
                                        className="h-full rounded-full bg-emerald-500 transition-all"
                                        style={{ width: `${paidPct}%` }}
                                      />
                                    </div>
                                  )}
                                </>
                              ) : (
                                <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                  {formatEnumLabel(p.billingType)}
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                              <div>Start: {formatDate(p.startDate)}</div>
                              <div>End: {formatDate(p.targetEndDate)}</div>
                            </td>
                            <td className="px-4 py-3">
                              <Badge value={p.status} />
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-1">
                                <Link
                                  to={`/projects/${p.id}`}
                                  title="View project details"
                                  aria-label={`View project ${p.name}`}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-brand-300"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                </Link>
                                {canManage && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    title="Edit project"
                                    aria-label={`Edit project ${p.name}`}
                                    onClick={() => openEdit(p)}
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </Button>
                                )}
                                {isSuperAdmin && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    title="Delete project"
                                    aria-label={`Delete project ${p.name}`}
                                    disabled={deleteMutation.isPending}
                                    className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/60 dark:hover:text-rose-300"
                                    onClick={() => setDeleteTarget(p)}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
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
        <ProjectFormModal
          key={editing ? `edit-${editing.id}` : 'create-project'}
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
        title="Delete Project"
        message={`Are you sure you want to delete project ${deleteTarget?.name || ''}?`}
        confirmLabel="Delete Project"
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
