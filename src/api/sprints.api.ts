import { api, unwrap } from './client';
import type { SprintVelocityResponse } from '../types/erp';

export interface CreateSprintPayload {
  projectId: number;
  name: string;
  startDate: string;
  endDate: string;
  plannedPoints?: number;
  completedPoints?: number;
  status?: 'PLANNED' | 'ACTIVE' | 'COMPLETED';
}

export const sprintsApi = {
  getVelocity: (params?: { projectId?: number; limit?: number }) =>
    unwrap(api.get('/sprints/velocity', { params })) as Promise<SprintVelocityResponse[]>,
  create: (payload: CreateSprintPayload) =>
    unwrap(api.post('/sprints', payload)) as Promise<SprintVelocityResponse>,
};
