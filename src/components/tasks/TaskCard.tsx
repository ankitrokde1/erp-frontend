import { useEffect, useRef, useState } from 'react';
import { CalendarClock, Clock, MoreVertical, Pencil, Trash2 } from 'lucide-react';
import { TASK_STATUSES, formatEnumLabel } from '../../constants/enums';
import type { TaskResponse, TaskStatus } from '../../types/erp';
import { getLocalTodayIso } from '../../utils/date';
import { formatDate } from '../../utils/format';
import { Badge } from '../ui/Badge';
import { ProgressBar } from '../ui/ProgressBar';

function getInitials(name: string | null | undefined): string {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || '?';
}

interface TaskCardProps {
  task: TaskResponse;
  projectName?: string;
  compact?: boolean;
  canUpdate?: boolean;
  canDelete?: boolean;
  draggable?: boolean;
  isUpdating?: boolean;
  onStatusChange?: (task: TaskResponse, nextStatus: TaskStatus) => void;
  onEdit?: (task: TaskResponse) => void;
  onLogHours?: (task: TaskResponse) => void;
  onDelete?: (task: TaskResponse) => void;
  onDragStart?: (task: TaskResponse) => void;
}

export function TaskCard({
  task,
  projectName,
  compact = false,
  canUpdate = false,
  canDelete = false,
  draggable = false,
  isUpdating = false,
  onStatusChange,
  onEdit,
  onLogHours,
  onDelete,
  onDragStart,
}: TaskCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

  const todayIso = getLocalTodayIso();
  const isOverdue = Boolean(task.dueDate && task.dueDate < todayIso && task.status !== 'DONE');
  const hasHoursBudget = (task.estimatedHours ?? 0) > 0;
  const hoursTone =
    hasHoursBudget && task.loggedHours > (task.estimatedHours ?? 0) ? 'rose' : 'brand';

  const hasMenu = (canUpdate && (onEdit || onLogHours)) || (canDelete && onDelete);

  return (
    <article
      draggable={draggable && canUpdate && !isUpdating}
      onDragStart={(e) => {
        if (!draggable || !canUpdate) return;
        e.dataTransfer.setData('text/plain', String(task.id));
        e.dataTransfer.effectAllowed = 'move';
        onDragStart?.(task);
      }}
      className={`surface-card group relative flex flex-col justify-between transition ${
        compact ? 'p-3' : 'p-3.5'
      } ${draggable && canUpdate ? 'cursor-grab active:cursor-grabbing' : ''} ${
        isUpdating ? 'opacity-60' : 'hover:border-brand-300 dark:hover:border-brand-700'
      }`}
    >
      <div>
        {/* Top bar: key + type + quick actions menu */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded bg-brand-50 px-1.5 py-0.5 font-mono text-[11px] font-bold text-brand-700 dark:bg-brand-900/50 dark:text-brand-300">
              {task.taskKey}
            </span>
            <Badge value={task.taskType} label={formatEnumLabel(task.taskType)} />
          </div>

          {hasMenu && (
            <div ref={menuRef} className="relative">
              <button
                type="button"
                aria-label={`Actions for ${task.taskKey}`}
                aria-expanded={menuOpen}
                disabled={isUpdating}
                onClick={() => setMenuOpen((prev) => !prev)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <MoreVertical className="h-3.5 w-3.5" />
              </button>

              {menuOpen && (
                <div className="absolute right-0 top-full z-20 mt-1 w-40 overflow-hidden rounded-lg border border-slate-200 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-slate-900">
                  {canUpdate && onEdit && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onEdit(task);
                      }}
                      className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit Task
                    </button>
                  )}
                  {canUpdate && onLogHours && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onLogHours(task);
                      }}
                      className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Clock className="h-3.5 w-3.5" />
                      Log Hours
                    </button>
                  )}
                  {canDelete && onDelete && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onDelete(task);
                      }}
                      className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete Task
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Title */}
        <h4
          className={`mt-2 font-semibold leading-snug text-slate-900 dark:text-white ${
            compact ? 'text-xs' : 'text-sm'
          }`}
        >
          {task.title}
        </h4>

        {/* Description (2-line clamp) */}
        {!compact && task.description && (
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            {task.description}
          </p>
        )}

        {/* Project & Priority & Due Date */}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <span
            title={projectName || task.projectCode}
            className="max-w-[160px] truncate rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            {projectName ? `${task.projectCode} • ${projectName}` : task.projectCode}
          </span>
          <Badge value={task.priority} />
          {task.dueDate && (
            <span
              className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium ${
                isOverdue
                  ? 'bg-rose-50 font-semibold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <CalendarClock className="h-3 w-3 shrink-0" />
              {isOverdue ? `Overdue (${formatDate(task.dueDate)})` : formatDate(task.dueDate)}
            </span>
          )}
        </div>

        {/* Hours progress */}
        {!compact && (
          <div className="mt-2.5">
            <div className="mb-1 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>Logged / Est.</span>
              <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                {task.loggedHours}h / {task.estimatedHours != null ? `${task.estimatedHours}h` : '—'}
              </span>
            </div>
            {hasHoursBudget && (
              <ProgressBar
                value={task.loggedHours}
                max={task.estimatedHours ?? 1}
                tone={hoursTone}
                size="xs"
              />
            )}
          </div>
        )}
      </div>

      {/* Footer: Assignee + Status quick dropdown */}
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
        <div className="flex min-w-0 items-center gap-1.5">
          <span
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-100 text-[10px] font-bold text-brand-700 dark:bg-brand-900/60 dark:text-brand-200"
            title={task.assigneeName || 'Unassigned'}
          >
            {getInitials(task.assigneeName)}
          </span>
          <span className="truncate text-xs text-slate-700 dark:text-slate-300">
            {task.assigneeName || 'Unassigned'}
          </span>
        </div>

        {canUpdate && onStatusChange ? (
          <select
            aria-label={`Status for ${task.taskKey}`}
            value={task.status}
            disabled={isUpdating}
            onChange={(e) => {
              const nextStatus = e.target.value as TaskStatus;
              if (nextStatus !== task.status) onStatusChange(task, nextStatus);
            }}
            className="max-w-[118px] rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-semibold text-slate-700 focus:border-brand-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {TASK_STATUSES.map((s) => (
              <option key={s} value={s}>
                {formatEnumLabel(s)}
              </option>
            ))}
          </select>
        ) : (
          <Badge value={task.status} />
        )}
      </div>
    </article>
  );
}
