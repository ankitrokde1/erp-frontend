import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { adminApi } from '../../api/admin.api';
import { FilterMenu } from '../../components/ui/FilterMenu';
import { Pagination } from '../../components/ui/Pagination';
import { Spinner } from '../../components/ui/Spinner';
import { formatDateTime } from '../../utils/format';

const ENTITY_TYPES = [
  'USER',
  'ROLE',
  'DEPARTMENT',
  'CLIENT',
  'PROJECT',
  'INVOICE',
  'LEAVE_REQUEST',
  'LEAVE_POLICY',
  'EMPLOYEE_LEAVE_BALANCE',
];

export function AuditLogsPage() {
  const [page, setPage] = useState(0);
  const [entityType, setEntityType] = useState('');
  const [search, setSearch] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'audit-logs', { page, entityType }],
    queryFn: () =>
      adminApi.listAuditLogs({
        page,
        size: 30,
        entityType: entityType || undefined,
      }),
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Audit Logs</h1>
          <p className="text-sm text-slate-500">Immutable record of security and administrative actions with trace IDs.</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Filter by actor, action, ID, or trace..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-field pl-9"
          />
        </div>
        <FilterMenu
          fields={[
            {
              key: 'entityType',
              label: 'Entity Type',
              options: ENTITY_TYPES.map((t) => ({ value: t, label: t.replace(/_/g, ' ') })),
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
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {isLoading ? (
          <Spinner />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3">Actor</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Entity</th>
                    <th className="px-4 py-3">Changes</th>
                    <th className="px-4 py-3">IP / Trace</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data?.content
                    .filter((log) => {
                      if (!search.trim()) return true;
                      const q = search.trim().toLowerCase();
                      const hay = `${log.actorEmail} ${log.action} ${log.entityType} ${log.entityId} ${log.traceId || ''} ${log.ipAddress || ''}`.toLowerCase();
                      return hay.includes(q);
                    })
                    .map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                        {formatDateTime(log.createdAt)}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">{log.actorEmail}</td>
                      <td className="px-4 py-3 font-mono font-semibold text-brand-700">{log.action}</td>
                      <td className="px-4 py-3 font-mono text-slate-700">
                        {log.entityType}#{log.entityId}
                      </td>
                      <td className="max-w-sm px-4 py-3 text-slate-700">
                        {log.oldValue && (
                          <div className="truncate text-rose-700" title={log.oldValue}>
                            - {log.oldValue}
                          </div>
                        )}
                        {log.newValue && (
                          <div className="truncate text-emerald-700" title={log.newValue}>
                            + {log.newValue}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-500">
                        <div>{log.ipAddress || '—'}</div>
                        <div>{log.traceId || '—'}</div>
                      </td>
                    </tr>
                  ))}
                  {data?.content.filter((log) => {
                    if (!search.trim()) return true;
                    const q = search.trim().toLowerCase();
                    const hay = `${log.actorEmail} ${log.action} ${log.entityType} ${log.entityId} ${log.traceId || ''} ${log.ipAddress || ''}`.toLowerCase();
                    return hay.includes(q);
                  }).length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                        No audit logs found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <Pagination page={data?.page} onPageChange={setPage} />
          </>
        )}
      </div>
    </div>
  );
}
