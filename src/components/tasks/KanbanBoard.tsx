import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { FULL_KANBAN_COLUMNS, type KanbanColumnConfig } from '../../constants/kanban';
import type { TaskResponse, TaskStatus } from '../../types/erp';
import { SkeletonBlock } from '../ui/Skeleton';
import { TaskCard } from './TaskCard';

interface KanbanBoardProps {
  tasks: TaskResponse[];
  columns?: KanbanColumnConfig[];
  projectNameById?: Map<number, string>;
  loading?: boolean;
  compact?: boolean;
  maxPerColumn?: number;
  columnTotals?: Partial<Record<TaskStatus, number>>;
  canUpdate?: boolean;
  canDelete?: boolean;
  draggable?: boolean;
  updatingTaskId?: number | null;
  onStatusChange?: (task: TaskResponse, nextStatus: TaskStatus) => void;
  onEdit?: (task: TaskResponse) => void;
  onLogHours?: (task: TaskResponse) => void;
  onDelete?: (task: TaskResponse) => void;
}

export function KanbanBoard({
  tasks,
  columns = FULL_KANBAN_COLUMNS,
  projectNameById,
  loading = false,
  compact = false,
  maxPerColumn,
  columnTotals,
  canUpdate = false,
  canDelete = false,
  draggable = true,
  updatingTaskId = null,
  onStatusChange,
  onEdit,
  onLogHours,
  onDelete,
}: KanbanBoardProps) {
  const prefersReduced = useReducedMotion();
  const [draggedTask, setDraggedTask] = useState<TaskResponse | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<TaskStatus | null>(null);

  if (loading) {
    return (
      <div className="flex gap-3 overflow-x-auto pb-2">
        {columns.map((col) => (
          <div
            key={col.status}
            className="surface-card min-w-[260px] flex-1 space-y-3 p-3"
          >
            <SkeletonBlock className="h-5 w-28" />
            <SkeletonBlock className="h-24 w-full" />
            <SkeletonBlock className="h-24 w-full" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="flex gap-3 overflow-x-auto pb-2">
      {columns.map((col) => {
        const colTasks = tasks.filter((t) => t.status === col.status);
        const visibleTasks = maxPerColumn ? colTasks.slice(0, maxPerColumn) : colTasks;
        const displayCount = columnTotals?.[col.status] ?? colTasks.length;
        const isDropTarget = dragOverStatus === col.status && draggedTask?.status !== col.status;

        return (
          <div
            key={col.status}
            onDragOver={(e) => {
              if (!draggable || !canUpdate || !draggedTask) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
              if (dragOverStatus !== col.status) setDragOverStatus(col.status);
            }}
            onDragLeave={() => {
              if (dragOverStatus === col.status) setDragOverStatus(null);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setDragOverStatus(null);
              if (!draggable || !canUpdate || !draggedTask || !onStatusChange) {
                setDraggedTask(null);
                return;
              }
              const dropped = draggedTask;
              setDraggedTask(null);
              if (dropped.status !== col.status) {
                onStatusChange(dropped, col.status);
              }
            }}
            className={`surface-card flex min-w-[265px] flex-1 flex-col border-t-4 ${
              col.accentClass
            } bg-slate-50/70 p-3 transition dark:bg-slate-900/70 ${
              isDropTarget ? 'ring-2 ring-accent-500' : ''
            }`}
          >
            <div className="mb-3 flex items-center justify-between gap-2 px-1">
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                {col.label}
              </h3>
              <span className="rounded-full bg-slate-200 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                {displayCount}
              </span>
            </div>

            {visibleTasks.length === 0 ? (
              <div className="flex flex-1 items-center justify-center rounded border border-dashed border-slate-200 px-3 py-8 text-center text-xs text-slate-400 dark:border-slate-800 dark:text-slate-500">
                {isDropTarget ? 'Drop task here' : 'No tasks'}
              </div>
            ) : (
              <div className="space-y-2.5">
                {visibleTasks.map((task) => (
                  <motion.div
                    key={task.id}
                    layout={!prefersReduced}
                    transition={{ duration: 0.16 }}
                  >
                    <TaskCard
                      task={task}
                      projectName={projectNameById?.get(task.projectId)}
                      compact={compact}
                      canUpdate={canUpdate}
                      canDelete={canDelete}
                      draggable={draggable}
                      isUpdating={updatingTaskId === task.id}
                      onStatusChange={onStatusChange}
                      onEdit={onEdit}
                      onLogHours={onLogHours}
                      onDelete={onDelete}
                      onDragStart={(t) => setDraggedTask(t)}
                    />
                  </motion.div>
                ))}
                {maxPerColumn && colTasks.length > maxPerColumn && (
                  <div className="pt-1 text-center text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    +{colTasks.length - maxPerColumn} more in {col.label}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
