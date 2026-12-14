import { api, unwrap } from './client';
import type { PageResponse, TimesheetResponse } from '../types/erp';

export interface LogTimesheetPayload {
  taskId: number;
  workDate: string;
  hoursLogged: number;
  billable?: boolean;
  workSummary: string;
}

export const timesheetsApi = {
  log: (payload: LogTimesheetPayload) =>
    unwrap(api.post('/timesheets', payload)) as Promise<TimesheetResponse>,
  listMy: (params?: { page?: number; size?: number; sort?: string }) =>
    unwrap(api.get('/timesheets/my', { params })) as Promise<PageResponse<TimesheetResponse>>,
  listByProject: (projectId: number, params?: { page?: number; size?: number; sort?: string }) =>
    unwrap(api.get(`/timesheets/project/${projectId}`, { params })) as Promise<PageResponse<TimesheetResponse>>,
  update: (id: number, payload: LogTimesheetPayload) =>
    unwrap(api.put(`/timesheets/${id}`, payload)) as Promise<TimesheetResponse>,
  remove: (id: number) => api.delete(`/timesheets/${id}`),
};
