import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { MessageSquarePlus } from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { adminApi } from '../../api/admin.api';
import { tasksApi, type TaskPayload } from '../../api/tasks.api';
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  TASK_TYPES,
  formatEnumLabel,
} from '../../constants/enums';
import { useAuth } from '../../context/authContextValue';
import { useToast } from '../../context/toastContextValue';
import { useAllPages } from '../../hooks/useAllPages';
import { useWithSeedFallback } from '../../hooks/useWithSeedFallback';
import { addDemoTaskComment, getTaskCommentsSeed } from '../../seed/devQaSupportSeed';
import type { TaskCommentItem } from '../../seed/types';
import type { ProjectResponse, TaskPriority, TaskResponse, TaskStatus, TaskType } from '../../types/erp';
import { formatDateTime, parseApiError } from '../../utils/format';
import { Button } from '../ui/Button';
import { DemoBadge } from '../ui/DemoBadge';
import { FormField } from '../ui/FormField';
import { Modal } from '../ui/Modal';

const taskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Task title is required')
    .max(200, 'Title must be at most 200 characters'),
  description: z.string().max(2000, 'Description must be at most 2000 characters').optional(),
  projectId: z.coerce.number().int().positive('Please select a project'),
  assigneeId: z.union([z.coerce.number().int().positive(), z.null()]).optional(),
  taskType: z.enum(['FEATURE', 'BUG', 'SUPPORT_TICKET', 'INFRA_DEVOPS']),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']),
  status: z.enum(['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'QA_TESTING', 'DONE', 'BLOCKED']),
  estimatedHours: z
    .union([z.coerce.number().min(0, 'Estimated hours cannot be negative'), z.null()])
    .optional(),
  dueDate: z.string().optional(),
});

type TaskFormValues = z.infer<typeof taskSchema>;

interface TaskFormModalProps {
  open: boolean;
  editing: TaskResponse | null;
  defaultProjectId?: number;
  defaultTaskType?: TaskType;
  defaultPriority?: TaskPriority;
  defaultStatus?: TaskStatus;
  projects: ProjectResponse[];
  onClose: () => void;
  onSuccess?: (saved: TaskResponse) => void;
}

export function TaskFormModal({
  open,
  editing,
  defaultProjectId = 0,
  defaultTaskType = 'FEATURE',
  defaultPriority = 'MEDIUM',
  defaultStatus = 'TODO',
  projects,
  onClose,
  onSuccess,
}: TaskFormModalProps) {
  const { hasPermission, user, activeRole } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();

  const [commentText, setCommentText] = useState('');
  const [localComments, setLocalComments] = useState<TaskCommentItem[] | null>(null);

  const commentsFallback = useWithSeedFallback<TaskCommentItem[]>({
    endpointKey: 'TASK_COMMENTS_LIST',
    queryKey: ['tasks', 'comments', editing?.id ?? 0],
    seedFn: () => getTaskCommentsSeed(editing?.id ?? 0),
    enabled: open && !!editing,
  });

  const canManageProjects = hasPermission('PROJECT_MANAGE');
  const canReadUsers = hasPermission('USER_READ');

  const usersQuery = useAllPages(
    ['users', 'task-assignees-all'],
    (p, s) => adminApi.listUsers({ page: p, size: s }),
    { enabled: open && canManageProjects && canReadUsers, staleTime: 120_000 },
  );

  const initialProjectId =
    editing?.projectId ?? (defaultProjectId > 0 ? defaultProjectId : projects[0]?.id ?? 0);

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<TaskFormValues>({
    resolver: zodResolver(taskSchema),
    defaultValues: {
      title: editing?.title ?? '',
      description: editing?.description ?? '',
      projectId: initialProjectId,
      assigneeId: editing
        ? editing.assigneeId
        : canManageProjects
          ? null
          : (user?.id ?? null),
      taskType: (editing?.taskType ?? defaultTaskType) as TaskType,
      priority: (editing?.priority ?? defaultPriority) as TaskPriority,
      status: (editing?.status ?? defaultStatus) as TaskStatus,
      estimatedHours: editing?.estimatedHours ?? null,
      dueDate: editing?.dueDate ?? '',
    },
  });

  const saveMutation = useMutation({
    mutationFn: (payload: TaskPayload) =>
      editing ? tasksApi.update(editing.id, payload) : tasksApi.create(payload),
    onSuccess: (saved) => {
      showToast(editing ? 'Task updated' : 'Task created', 'success');
      qc.invalidateQueries({ queryKey: ['tasks'] });
      qc.invalidateQueries({ queryKey: ['projects'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      onSuccess?.(saved);
      onClose();
    },
    onError: (err) => {
      const parsed = parseApiError(err);
      if (parsed.fieldErrors) {
        const validFields: (keyof TaskFormValues)[] = [
          'title',
          'description',
          'projectId',
          'assigneeId',
          'taskType',
          'priority',
          'status',
          'estimatedHours',
          'dueDate',
        ];
        for (const [key, msg] of Object.entries(parsed.fieldErrors)) {
          if (validFields.includes(key as keyof TaskFormValues)) {
            setError(key as keyof TaskFormValues, { type: 'server', message: msg });
          }
        }
      }
      showToast(parsed.message, 'error');
    },
  });

  const onSubmit = (values: TaskFormValues) => {
    saveMutation.mutate({
      title: values.title.trim(),
      description: values.description?.trim() || undefined,
      projectId: values.projectId,
      assigneeId: values.assigneeId || null,
      taskType: values.taskType,
      priority: values.priority,
      status: values.status,
      estimatedHours: values.estimatedHours ?? null,
      dueDate: values.dueDate || null,
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? `Edit Task (${editing.taskKey})` : 'Create Task'}
      size="lg"
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4 sm:grid-cols-2">
        <FormField label="Title" required error={errors.title?.message} className="sm:col-span-2">
          <input
            type="text"
            maxLength={200}
            placeholder="Describe what needs to be delivered"
            {...register('title')}
            className="input-field"
          />
        </FormField>

        <FormField label="Project" required error={errors.projectId?.message}>
          <select
            disabled={!!editing}
            {...register('projectId', { valueAsNumber: true })}
            className="input-field"
          >
            <option value={0}>Select project...</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.projectCode} — {p.name}
              </option>
            ))}
          </select>
        </FormField>

        <FormField label="Assignee" error={errors.assigneeId?.message}>
          {canManageProjects && canReadUsers ? (
            <Controller
              name="assigneeId"
              control={control}
              render={({ field }) => (
                <select
                  value={field.value ?? ''}
                  onChange={(e) =>
                    field.onChange(e.target.value ? Number(e.target.value) : null)
                  }
                  className="input-field"
                >
                  <option value="">Unassigned</option>
                  {(usersQuery.data || [])
                    .filter((u) => u.active)
                    .map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.employeeCode} — {u.fullName}
                      </option>
                    ))}
                </select>
              )}
            />
          ) : (
            <input
              type="text"
              disabled
              value={
                editing ? editing.assigneeName || 'Unassigned' : user?.fullName || 'Assigned to me'
              }
              className="input-field"
            />
          )}
        </FormField>

        <FormField label="Task Type" error={errors.taskType?.message}>
          <select {...register('taskType')} className="input-field">
            {TASK_TYPES.map((t) => (
              <option key={t} value={t}>
                {formatEnumLabel(t)}
              </option>
            ))}
          </select>
        </FormField>

        <FormField label="Priority" error={errors.priority?.message}>
          <select {...register('priority')} className="input-field">
            {TASK_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </FormField>

        <FormField label="Status" error={errors.status?.message}>
          <select {...register('status')} className="input-field">
            {TASK_STATUSES.map((s) => (
              <option key={s} value={s}>
                {formatEnumLabel(s)}
              </option>
            ))}
          </select>
        </FormField>

        <FormField label="Estimated Hours" error={errors.estimatedHours?.message}>
          <Controller
            name="estimatedHours"
            control={control}
            render={({ field }) => (
              <input
                type="number"
                min="0"
                step="0.25"
                placeholder="e.g. 8"
                value={field.value ?? ''}
                onChange={(e) =>
                  field.onChange(e.target.value === '' ? null : Number(e.target.value))
                }
                className="input-field"
              />
            )}
          />
        </FormField>

        <FormField label="Due Date" error={errors.dueDate?.message}>
          <input type="date" {...register('dueDate')} className="input-field" />
        </FormField>

        <FormField
          label="Description"
          error={errors.description?.message}
          className="sm:col-span-2"
        >
          <textarea
            rows={3}
            maxLength={2000}
            placeholder="Acceptance criteria, technical notes, or links..."
            {...register('description')}
            className="input-field"
          />
        </FormField>

        <div className="flex justify-end gap-2 sm:col-span-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saveMutation.isPending}>
            {saveMutation.isPending ? 'Saving...' : editing ? 'Update Task' : 'Create Task'}
          </Button>
        </div>
      </form>

      {editing && (
        <div className="mt-6 border-t border-slate-200 pt-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Task Discussion
            </h3>
            {commentsFallback.isSeed && <DemoBadge label="Demo comments" />}
          </div>

          {commentsFallback.unavailable ? (
            <p className="rounded-lg border border-dashed border-slate-200 px-3 py-3 text-xs text-slate-500">
              Not available yet — backend task comments endpoint is not implemented.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="max-h-44 space-y-2 overflow-y-auto pr-1">
                {(localComments ?? commentsFallback.data ?? []).map((c) => (
                  <div
                    key={c.id}
                    className="rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">
                        {c.authorName}{' '}
                        <span className="font-normal text-slate-500">({c.authorRole})</span>
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {formatDateTime(c.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-700">{c.body}</p>
                  </div>
                ))}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={500}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Add comment (saved to browser demo store)..."
                  className="input-field h-9 flex-1 text-xs"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={!commentText.trim()}
                  onClick={() => {
                    if (!commentText.trim()) return;
                    addDemoTaskComment(editing.id, {
                      body: commentText,
                      authorName: user?.fullName || 'Current User',
                      authorCode: user?.employeeCode || 'EMP',
                      authorRole: activeRole.replace('ROLE_', '').replace(/_/g, ' '),
                    });
                    setLocalComments(getTaskCommentsSeed(editing.id));
                    setCommentText('');
                    showToast('Demo mode: comment saved to browser localStorage only.', 'info');
                  }}
                >
                  <MessageSquarePlus className="h-3.5 w-3.5" />
                  Comment
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
