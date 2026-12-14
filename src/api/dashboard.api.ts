import { api, unwrap } from './client';
import type { DashboardSummaryResponse } from '../types/erp';

export const dashboardApi = {
  getSummary: () =>
    unwrap(api.get('/dashboard/summary')) as Promise<DashboardSummaryResponse>,
};
