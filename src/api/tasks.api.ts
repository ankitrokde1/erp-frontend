import { api, unwrap } from './client';
import type { PageResponse, TaskPriority, TaskResponse, TaskStatus, TaskType } from '../types/erp';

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
}

export const tasksApi = {
  getById: (id: number) => unwrap(api.get(`/tasks/${id}`)) as Promise<TaskResponse>,
  listByProject: (projectId: number, params?: { page?: number; size?: number; sort?: string }) =>
    unwrap(api.get(`/tasks/project/${projectId}`, { params })) as Promise<PageResponse<TaskResponse>>,
  listMy: (params?: { page?: number; size?: number; sort?: string }) =>
    unwrap(api.get('/tasks/my', { params })) as Promise<PageResponse<TaskResponse>>,
  create: (payload: TaskPayload) => unwrap(api.post('/tasks', payload)) as Promise<TaskResponse>,
  update: (id: number, payload: TaskPayload) =>
    unwrap(api.put(`/tasks/${id}`, payload)) as Promise<TaskResponse>,
  remove: (id: number) => api.delete(`/tasks/${id}`),
};
