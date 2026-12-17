import type { TaskStatus } from '../types/erp';

export interface KanbanColumnConfig {
  status: TaskStatus;
  label: string;
  accentClass: string;
}

export const FULL_KANBAN_COLUMNS: KanbanColumnConfig[] = [
  { status: 'TODO', label: 'To Do', accentClass: 'border-t-slate-400' },
  { status: 'IN_PROGRESS', label: 'In Progress', accentClass: 'border-t-brand-600' },
  { status: 'IN_REVIEW', label: 'In Review', accentClass: 'border-t-indigo-500' },
  { status: 'QA_TESTING', label: 'QA Testing', accentClass: 'border-t-violet-500' },
  { status: 'BLOCKED', label: 'Blocked', accentClass: 'border-t-rose-500' },
  { status: 'DONE', label: 'Done', accentClass: 'border-t-emerald-500' },
];

export const COMPACT_KANBAN_COLUMNS: KanbanColumnConfig[] = [
  { status: 'TODO', label: 'To Do', accentClass: 'border-t-slate-400' },
  { status: 'IN_PROGRESS', label: 'In Progress', accentClass: 'border-t-brand-600' },
  { status: 'IN_REVIEW', label: 'Review', accentClass: 'border-t-accent-500' },
  { status: 'DONE', label: 'Done', accentClass: 'border-t-emerald-500' },
];
