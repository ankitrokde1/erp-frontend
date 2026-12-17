import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { adminApi } from '../../api/admin.api';
import { AUDIT_ENTITY_TYPES, formatEnumLabel } from '../../constants/enums';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { FilterMenu } from '../../components/ui/FilterMenu';
import { PageHeader } from '../../components/ui/PageHeader';
import { Pagination } from '../../components/ui/Pagination';
import { SkeletonTable } from '../../components/ui/Skeleton';
import { Toolbar } from '../../components/ui/Toolbar';
import { formatDateTime } from '../../utils/format';

export function AuditLogsPage() {
  const [page, setPage] = useState(0);
  const [entityType, setEntityType] = useState('');
  const [search, setSearch] = useState('');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin', 'audit-logs', { page, entityType }],
    queryFn: () =>
      adminApi.listAuditLogs({
        page,
        size: 30,
        entityType: entityType || undefined,
      }),
  });

  const filteredLogs = (data?.content || []).filter((log) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    const hay =
      `${log.actorEmail} ${log.action} ${log.entityType} ${log.entityId} ${log.traceId || ''} ${log.ipAddress || ''}`.toLowerCase();
    return hay.includes(q);
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Audit Logs"
        subtitle="Immutable record of security and administrative actions with trace IDs."
      />

      <Toolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Filter by actor, action, ID, or trace..."
        searchPageOnlyNote
        rightSlot={
          <FilterMenu
            fields={[
              {
                key: 'entityType',
                label: 'Entity Type',
                options: AUDIT_ENTITY_TYPES.map((t) => ({ value: t, label: formatEnumLabel(t) })),
              },
            ]}
            values={{
              ...(entityType ? { entityType } : {}),
            }}
            onApply={(next) => {
              setEntityType(next.entityType || '');
              setPage(0);
            }}
          />
        }
      />

      {isError ? (
        <ErrorAlert error={error} title="Failed to load audit logs" onRetry={() => refetch()} />
      ) : isLoading ? (
        <SkeletonTable rows={8} columns={6} />
      ) : (
        <div className="surface-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="table-head">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Entity</th>
                  <th className="px-4 py-3">Changes</th>
                  <th className="px-4 py-3">IP / Trace</th>
                </tr>
              </thead>
              <tbody className="table-divide">
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={6}>
                      <EmptyState message="No audit logs found." />
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((log) => (
                    <tr key={log.id} className="table-row-hover">
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600 dark:text-slate-400">
                        {formatDateTime(log.createdAt)}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                        {log.actorEmail}
                      </td>
                      <td className="px-4 py-3 font-mono font-semibold text-brand-700 dark:text-brand-400">
                        {log.action}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-700 dark:text-slate-300">
                        {log.entityType}#{log.entityId}
                      </td>
                      <td className="max-w-sm px-4 py-3 text-slate-700 dark:text-slate-300">
                        {log.oldValue && (
                          <div
                            className="truncate text-rose-700 dark:text-rose-400"
                            title={log.oldValue}
                          >
                            - {log.oldValue}
                          </div>
                        )}
                        {log.newValue && (
                          <div
                            className="truncate text-emerald-700 dark:text-emerald-400"
                            title={log.newValue}
                          >
                            + {log.newValue}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        <div>{log.ipAddress || '—'}</div>
                        <div>{log.traceId || '—'}</div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <Pagination page={data?.page} onPageChange={setPage} />
        </div>
      )}
    </div>
  );
}
