import { api, unwrap } from './client';
import type { QaTestCaseResponse, QaTestCaseStatus } from '../types/erp';

export interface CreateQaTestCasePayload {
  taskId: number;
  title: string;
  description?: string;
}

export const qaApi = {
  listTestCases: (params?: { taskId?: number; status?: QaTestCaseStatus }) =>
    unwrap(api.get('/qa/test-cases', { params })) as Promise<QaTestCaseResponse[]>,
  createTestCase: (payload: CreateQaTestCasePayload) =>
    unwrap(api.post('/qa/test-cases', payload)) as Promise<QaTestCaseResponse>,
  updateStatus: (id: number, status: QaTestCaseStatus) =>
    unwrap(api.patch(`/qa/test-cases/${id}/status`, { status })) as Promise<QaTestCaseResponse>,
};
