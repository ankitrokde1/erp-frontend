import { api, unwrap } from './client';
import type {
  LeaveAccrualMode,
  LeaveBalanceResponse,
  LeavePolicyResponse,
  LeaveResponse,
  LeaveStatus,
  LeaveType,
  PageResponse,
} from '../types/erp';

export interface ApplyLeavePayload {
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string;
}

export interface ReviewLeavePayload {
  status: 'APPROVED' | 'REJECTED';
  remark?: string;
}

export interface LeavePolicyPayload {
  policyName: string;
  accrualMode: LeaveAccrualMode;
  monthlyAccrualDays: number;
  annualQuota: number;
  maxCarryForward: number;
}

export interface LeaveBalanceAdjustPayload {
  userId: number;
  year?: number;
  daysDelta: number;
  reason: string;
}

export const leavesApi = {
  apply: (payload: ApplyLeavePayload) =>
    unwrap(api.post('/leaves', payload)) as Promise<LeaveResponse>,
  listMy: (params?: { page?: number; size?: number; sort?: string }) =>
    unwrap(api.get('/leaves/my', { params })) as Promise<PageResponse<LeaveResponse>>,
  getMyBalance: (year?: number) =>
    unwrap(api.get('/leaves/my/balance', { params: year ? { year } : undefined })) as Promise<LeaveBalanceResponse>,
  getEmployeeBalance: (userId: number, year?: number) =>
    unwrap(
      api.get(`/leaves/balances/${userId}`, { params: year ? { year } : undefined }),
    ) as Promise<LeaveBalanceResponse>,
  getPolicy: () => unwrap(api.get('/leaves/policy')) as Promise<LeavePolicyResponse>,
  updatePolicy: (payload: LeavePolicyPayload) =>
    unwrap(api.put('/leaves/policy', payload)) as Promise<LeavePolicyResponse>,
  adjustBalance: (payload: LeaveBalanceAdjustPayload) =>
    unwrap(api.post('/leaves/adjust', payload)) as Promise<LeaveBalanceResponse>,
  listAll: (params?: {
    status?: LeaveStatus;
    leaveType?: LeaveType;
    userId?: number;
    search?: string;
    fromDate?: string;
    toDate?: string;
    page?: number;
    size?: number;
    sort?: string;
  }) => unwrap(api.get('/leaves', { params })) as Promise<PageResponse<LeaveResponse>>,
  review: (id: number, payload: ReviewLeavePayload) =>
    unwrap(api.patch(`/leaves/${id}/review`, payload)) as Promise<LeaveResponse>,
  cancel: (id: number) => unwrap(api.patch(`/leaves/${id}/cancel`)) as Promise<LeaveResponse>,
};
