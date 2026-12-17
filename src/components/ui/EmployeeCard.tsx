import { Link } from 'react-router-dom';
import { ArrowUpRight, Mail, Pencil, Phone, Trash2, UserCheck } from 'lucide-react';
import type { UserResponse } from '../../types/erp';
import { formatCurrency } from '../../utils/format';
import { Badge } from './Badge';
import { Button } from './Button';

interface EmployeeCardProps {
  employee: UserResponse;
  detailTo?: string;
  canManage?: boolean;
  canViewSalary?: boolean;
  deletePending?: boolean;
  onEdit?: (employee: UserResponse) => void;
  onDelete?: (employee: UserResponse) => void;
}

export function EmployeeCard({
  employee,
  detailTo,
  canManage = false,
  canViewSalary = false,
  deletePending = false,
  onEdit,
  onDelete,
}: EmployeeCardProps) {
  const initials = employee.fullName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  return (
    <article className="surface-card flex flex-col justify-between p-5 transition-shadow hover:shadow-md">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-100 font-display text-sm font-bold text-brand-700 dark:bg-brand-900/60 dark:text-brand-200">
              {initials || 'EM'}
            </div>
            <div className="min-w-0">
              {detailTo ? (
                <Link
                  to={detailTo}
                  className="group inline-flex max-w-full items-center gap-1 font-semibold text-slate-900 hover:text-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-white dark:hover:text-brand-300"
                >
                  <span className="truncate">{employee.fullName}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-60 transition group-hover:opacity-100" />
                </Link>
              ) : (
                <h3 className="truncate font-semibold text-slate-900 dark:text-white">
                  {employee.fullName}
                </h3>
              )}
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono font-semibold text-brand-700 dark:text-brand-300">
                  {employee.employeeCode}
                </span>
                {employee.designation ? ` • ${employee.designation}` : ''}
              </p>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1">
            <Badge value={employee.active ? 'ACTIVE' : 'INACTIVE'} />
            {employee.locked && <Badge value="LOCKED" />}
          </div>
        </div>

        <div className="mt-4 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
          <div className="flex items-center gap-2 truncate">
            <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="truncate">{employee.email}</span>
          </div>
          {employee.phone && (
            <div className="flex items-center gap-2">
              <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span>{employee.phone}</span>
            </div>
          )}
          <div className="flex items-center gap-2 truncate">
            <UserCheck className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="truncate">
              Manager: {employee.reportingManagerName || 'Unassigned'}
            </span>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            Dept: {employee.departmentCode || '—'}
          </span>
          <Badge
            value={employee.employmentType || 'FULL_TIME'}
            label={(employee.employmentType || 'FULL_TIME').replace('_', ' ')}
          />
          {canViewSalary && employee.monthlySalary != null && employee.monthlySalary > 0 && (
            <span className="rounded-full bg-brand-50 px-2.5 py-0.5 font-semibold text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
              {formatCurrency(employee.monthlySalary)}/mo
            </span>
          )}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
        <div className="flex flex-wrap gap-1">
          {employee.roles.map((r) => (
            <span
              key={r}
              className="rounded-md bg-accent-50 px-2 py-0.5 text-[11px] font-semibold text-accent-700 dark:bg-accent-950/60 dark:text-accent-300"
            >
              {r.replace('ROLE_', '')}
            </span>
          ))}
        </div>
        {canManage && (
          <div className="inline-flex shrink-0 gap-1">
            {onEdit && (
              <Button
                variant="ghost"
                size="sm"
                aria-label={`Edit ${employee.fullName}`}
                title="Edit employee"
                onClick={() => onEdit(employee)}
              >
                <Pencil className="h-3.5 w-3.5" />
              </Button>
            )}
            {onDelete && (
              <Button
                variant="ghost"
                size="sm"
                aria-label={`Delete ${employee.fullName}`}
                title="Deactivate & Delete"
                disabled={deletePending}
                className="text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50"
                onClick={() => onDelete(employee)}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
