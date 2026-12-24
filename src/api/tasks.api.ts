import { api, unwrap } from './client';
import type {
  PageResponse,
  TaskActivityDayResponse,
  TaskCommentResponse,
  TaskPriority,
  TaskResponse,
  TaskStatus,
  TaskType,
} from '../types/erp';

export interface TaskPayload {
  title: string;
  description?: string;
  projectId: number;
  assigneeId?: number | null;
  taskType?: TaskType;
  priority?: TaskPriority;
  status?: TaskStatus;
  estimatedHours?: number | null;
  loggedHours?: number | null;
  dueDate?: string | null;
  sprintId?: number | null;
  storyPoints?: number | null;
}

export interface TaskFilterParams {
  projectId?: number;
  assigneeId?: number;
  status?: TaskStatus;
  priority?: TaskPriority;
  taskType?: TaskType;
  search?: string;
  page?: number;
  size?: number;
  sort?: string;
}

export const tasksApi = {
  getById: (id: number) => unwrap(api.get(`/tasks/${id}`)) as Promise<TaskResponse>,
  listAll: (params?: TaskFilterParams) =>
    unwrap(api.get('/tasks', { params })) as Promise<PageResponse<TaskResponse>>,
  listQaQueue: (params?: { status?: TaskStatus[]; projectId?: number; page?: number; size?: number; sort?: string }) =>
    unwrap(
      api.get('/tasks/qa-queue', {
        params: params
          ? {
              ...params,
              status: params.status?.length ? params.status.join(',') : undefined,
            }
          : undefined,
      }),
    ) as Promise<PageResponse<TaskResponse>>,
  listByProject: (projectId: number, params?: Omit<TaskFilterParams, 'projectId'>) =>
    unwrap(api.get(`/tasks/project/${projectId}`, { params })) as Promise<PageResponse<TaskResponse>>,
  listMy: (params?: Omit<TaskFilterParams, 'assigneeId'>) =>
    unwrap(api.get('/tasks/my', { params })) as Promise<PageResponse<TaskResponse>>,
  getActivity: (params?: { days?: number; scope?: 'my' | 'org' }) =>
    unwrap(api.get('/tasks/activity', { params })) as Promise<TaskActivityDayResponse[]>,
  listComments: (taskId: number) =>
    unwrap(api.get(`/tasks/${taskId}/comments`)) as Promise<TaskCommentResponse[]>,
  addComment: (taskId: number, body: string) =>
    unwrap(api.post(`/tasks/${taskId}/comments`, { body })) as Promise<TaskCommentResponse>,
  create: (payload: TaskPayload) => unwrap(api.post('/tasks', payload)) as Promise<TaskResponse>,
  update: (id: number, payload: TaskPayload) =>
    unwrap(api.put(`/tasks/${id}`, payload)) as Promise<TaskResponse>,
  remove: (id: number) => api.delete(`/tasks/${id}`),
};
