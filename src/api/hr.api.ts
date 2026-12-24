import { api, unwrap } from './client';
import { downloadBlobFile } from '../utils/download';
import type {
  AnnouncementCategory,
  AnnouncementResponse,
  AttendanceRegularizationResponse,
  AttendanceResponse,
  AttendanceStatus,
  HolidayResponse,
  HolidayType,
  HrDocumentResponse,
  HrDocumentType,
  OnboardingStatus,
  OnboardingTaskResponse,
  PageResponse,
  PayrollResponse,
  PayrollSummaryResponse,
  RegularizationStatus,
  WorkMode,
} from '../types/erp';

export interface HolidayPayload {
  holidayDate: string;
  name: string;
  holidayType?: HolidayType;
  description?: string;
}

export interface AttendanceCheckInPayload {
  workMode?: WorkMode;
  notes?: string;
}

export interface AttendanceMarkPayload {
  userId: number;
  workDate: string;
  status: AttendanceStatus;
  workMode?: WorkMode;
  workHours?: number;
  notes?: string;
}

export interface AttendanceRegularizationPayload {
  workDate: string;
  requestedStatus?: AttendanceStatus;
  requestedWorkMode?: WorkMode;
  requestedHours: number;
  reason: string;
}

export interface ReviewRegularizationPayload {
  status: 'APPROVED' | 'REJECTED';
  remark?: string;
}

export interface AnnouncementPayload {
  title: string;
  category?: AnnouncementCategory;
  content: string;
  pinned?: boolean;
}

export interface HrDocumentPayload {
  userId?: number;
  docType: HrDocumentType;
  title: string;
  documentUrl?: string;
  referenceCode?: string;
  notes?: string;
}

export interface UploadHrDocumentPayload {
  file: File;
  docType: HrDocumentType;
  title: string;
  userId?: number;
  referenceCode?: string;
  notes?: string;
}

export interface OnboardingTaskPayload {
  userId: number;
  title: string;
  category?: string;
  dueDate?: string;
  notes?: string;
}

export const hrApi = {
  // Holidays
  listHolidays: (year?: number) =>
    unwrap(api.get('/hr/holidays', { params: year ? { year } : undefined })) as Promise<HolidayResponse[]>,
  createHoliday: (payload: HolidayPayload) =>
    unwrap(api.post('/hr/holidays', payload)) as Promise<HolidayResponse>,
  deleteHoliday: (id: number) => api.delete(`/hr/holidays/${id}`),

  // Attendance
  checkIn: (payload?: AttendanceCheckInPayload) =>
    unwrap(api.post('/hr/attendance/check-in', payload || {})) as Promise<AttendanceResponse>,
  checkOut: (payload?: AttendanceCheckInPayload) =>
    unwrap(api.post('/hr/attendance/check-out', payload || {})) as Promise<AttendanceResponse>,
  listMyAttendance: (params?: { page?: number; size?: number }) =>
    unwrap(api.get('/hr/attendance/my', { params })) as Promise<PageResponse<AttendanceResponse>>,
  listTeamAttendance: (params?: {
    workDate?: string;
    departmentCode?: string;
    search?: string;
    includeShiftMetrics?: boolean;
    page?: number;
    size?: number;
  }) => unwrap(api.get('/hr/attendance/team', { params })) as Promise<PageResponse<AttendanceResponse>>,
  markAttendance: (payload: AttendanceMarkPayload) =>
    unwrap(api.put('/hr/attendance/mark', payload)) as Promise<AttendanceResponse>,
  requestRegularization: (payload: AttendanceRegularizationPayload) =>
    unwrap(api.post('/hr/attendance/regularize', payload)) as Promise<AttendanceRegularizationResponse>,
  listMyRegularizations: (params?: { page?: number; size?: number }) =>
    unwrap(api.get('/hr/attendance/regularizations/my', { params })) as Promise<
      PageResponse<AttendanceRegularizationResponse>
    >,
  listAllRegularizations: (params?: { status?: RegularizationStatus; page?: number; size?: number }) =>
    unwrap(api.get('/hr/attendance/regularizations', { params })) as Promise<
      PageResponse<AttendanceRegularizationResponse>
    >,
  reviewRegularization: (id: number, payload: ReviewRegularizationPayload) =>
    unwrap(api.patch(`/hr/attendance/regularizations/${id}/review`, payload)) as Promise<
      AttendanceRegularizationResponse
    >,

  // Payroll
  generatePayroll: (payload: { year: number; month: number }) =>
    unwrap(api.post('/hr/payroll/generate', payload)) as Promise<PayrollResponse[]>,
  listMyPayrolls: (params?: { page?: number; size?: number }) =>
    unwrap(api.get('/hr/payroll/my', { params })) as Promise<PageResponse<PayrollResponse>>,
  listAllPayrolls: (params?: { year?: number; month?: number; page?: number; size?: number }) =>
    unwrap(api.get('/hr/payroll', { params })) as Promise<PageResponse<PayrollResponse>>,
  getPayrollSummary: (params?: { year?: number; month?: number; months?: number }) =>
    unwrap(api.get('/hr/payroll/summary', { params })) as Promise<PayrollSummaryResponse>,
  markPayrollPaid: (id: number, paymentReference?: string) =>
    unwrap(api.patch(`/hr/payroll/${id}/mark-paid`, { paymentReference })) as Promise<PayrollResponse>,
  recalculatePayroll: (id: number) =>
    unwrap(api.post(`/hr/payroll/${id}/recalculate`)) as Promise<PayrollResponse>,
  downloadPayslipPdf: async (id: number, slipNumber: string) => {
    const response = await api.get(`/hr/payroll/${id}/pdf`, { responseType: 'blob' });
    downloadBlobFile(response.data, `${slipNumber}.pdf`);
  },

  // Announcements & Documents
  listAnnouncements: () =>
    unwrap(api.get('/hr/announcements')) as Promise<AnnouncementResponse[]>,
  createAnnouncement: (payload: AnnouncementPayload) =>
    unwrap(api.post('/hr/announcements', payload)) as Promise<AnnouncementResponse>,
  deleteAnnouncement: (id: number) => api.delete(`/hr/announcements/${id}`),

  listMyDocuments: () =>
    unwrap(api.get('/hr/documents/my')) as Promise<HrDocumentResponse[]>,
  listAllDocuments: (params?: {
    employeeId?: number;
    docType?: HrDocumentType;
    verified?: boolean;
    search?: string;
    page?: number;
    size?: number;
  }) => unwrap(api.get('/hr/documents', { params })) as Promise<PageResponse<HrDocumentResponse>>,
  addDocument: (payload: HrDocumentPayload) =>
    unwrap(api.post('/hr/documents', payload)) as Promise<HrDocumentResponse>,
  uploadDocument: (payload: UploadHrDocumentPayload) => {
    const form = new FormData();
    form.append('file', payload.file);
    form.append('docType', payload.docType);
    form.append('title', payload.title);
    if (payload.userId) form.append('userId', String(payload.userId));
    if (payload.referenceCode) form.append('referenceCode', payload.referenceCode);
    if (payload.notes) form.append('notes', payload.notes);
    return unwrap(
      api.post('/hr/documents/upload', form, { headers: { 'Content-Type': undefined } }),
    ) as Promise<HrDocumentResponse>;
  },
  downloadDocumentFile: async (id: number, fallbackFileName: string) => {
    const response = await api.get(`/hr/documents/${id}/download`, { responseType: 'blob' });
    downloadBlobFile(response.data, fallbackFileName);
  },
  verifyDocument: (id: number) =>
    unwrap(api.patch(`/hr/documents/${id}/verify`)) as Promise<HrDocumentResponse>,
  deleteDocument: (id: number) => api.delete(`/hr/documents/${id}`),

  // Onboarding
  listOnboarding: (params?: { userId?: number; status?: OnboardingStatus }) =>
    unwrap(api.get('/hr/onboarding', { params })) as Promise<OnboardingTaskResponse[]>,
  createOnboarding: (payload: OnboardingTaskPayload) =>
    unwrap(api.post('/hr/onboarding', payload)) as Promise<OnboardingTaskResponse>,
  updateOnboardingStatus: (id: number, status: OnboardingStatus) =>
    unwrap(api.patch(`/hr/onboarding/${id}/status`, { status })) as Promise<OnboardingTaskResponse>,
};
