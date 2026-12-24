import { api, unwrap } from './client';
import type { BillingType, PageResponse, ProjectResponse, ProjectStatus } from '../types/erp';

export interface ProjectPayload {
  projectCode: string;
  name: string;
  description?: string;
  clientId: number;
  projectManagerId: number;
  billingType?: BillingType;
  budgetAmount?: number;
  currency?: string;
  startDate?: string;
  targetEndDate?: string;
  status?: ProjectStatus;
  showOnPortfolio?: boolean;
  publicSummary?: string;
  techStack?: string;
  thumbnailUrl?: string;
  caseStudyUrl?: string;
  displayOrder?: number;
}

export const projectsApi = {
  list: (params?: {
    status?: ProjectStatus;
    clientId?: number;
    billingType?: BillingType;
    search?: string;
    page?: number;
    size?: number;
    sort?: string;
  }) => unwrap(api.get('/projects', { params })) as Promise<PageResponse<ProjectResponse>>,
  getById: (id: number) => unwrap(api.get(`/projects/${id}`)) as Promise<ProjectResponse>,
  create: (payload: ProjectPayload) =>
    unwrap(api.post('/projects', payload)) as Promise<ProjectResponse>,
  update: (id: number, payload: ProjectPayload) =>
    unwrap(api.put(`/projects/${id}`, payload)) as Promise<ProjectResponse>,
  remove: (id: number) => api.delete(`/projects/${id}`),
};
