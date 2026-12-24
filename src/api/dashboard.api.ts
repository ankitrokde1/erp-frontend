import { api, unwrap } from './client';
import type { DashboardSummaryResponse } from '../types/erp';

export const dashboardApi = {
  getSummary: () => unwrap(api.get('/dashboard/summary')) as Promise<DashboardSummaryResponse>,
  getSummaryWithComparison: (params?: { comparePreviousMonth?: boolean; month?: string }) =>
    unwrap(api.get('/dashboard/summary', { params })) as Promise<DashboardSummaryResponse>,
};
