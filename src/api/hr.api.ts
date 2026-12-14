import { api, unwrap } from './client';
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
  PageResponse,
  PayrollResponse,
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
  listTeamAttendance: (params?: { workDate?: string; page?: number; size?: number }) =>
    unwrap(api.get('/hr/attendance/team', { params })) as Promise<PageResponse<AttendanceResponse>>,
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
  markPayrollPaid: (id: number, paymentReference?: string) =>
    unwrap(api.patch(`/hr/payroll/${id}/mark-paid`, { paymentReference })) as Promise<PayrollResponse>,
  recalculatePayroll: (id: number) =>
    unwrap(api.post(`/hr/payroll/${id}/recalculate`)) as Promise<PayrollResponse>,
  downloadPayslipPdf: async (id: number, slipNumber: string) => {
    const response = await api.get(`/hr/payroll/${id}/pdf`, { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${slipNumber}.pdf`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  // Announcements & Documents
  listAnnouncements: () =>
    unwrap(api.get('/hr/announcements')) as Promise<AnnouncementResponse[]>,
  createAnnouncement: (payload: AnnouncementPayload) =>
    unwrap(api.post('/hr/announcements', payload)) as Promise<AnnouncementResponse>,
  deleteAnnouncement: (id: number) => api.delete(`/hr/announcements/${id}`),

  listMyDocuments: () =>
    unwrap(api.get('/hr/documents/my')) as Promise<HrDocumentResponse[]>,
  listAllDocuments: (params?: { page?: number; size?: number }) =>
    unwrap(api.get('/hr/documents', { params })) as Promise<PageResponse<HrDocumentResponse>>,
  addDocument: (payload: HrDocumentPayload) =>
    unwrap(api.post('/hr/documents', payload)) as Promise<HrDocumentResponse>,
  verifyDocument: (id: number) =>
    unwrap(api.patch(`/hr/documents/${id}/verify`)) as Promise<HrDocumentResponse>,
  deleteDocument: (id: number) => api.delete(`/hr/documents/${id}`),
};
