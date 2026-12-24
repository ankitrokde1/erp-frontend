import { api, unwrap } from './client';
import { downloadBlobFile } from '../utils/download';
import type {
  InvoicePaymentResponse,
  InvoiceResponse,
  InvoiceStatus,
  PageResponse,
} from '../types/erp';

export interface InvoiceLineItemPayload {
  description: string;
  quantity: number;
  unitPrice: number;
}

export interface CreateInvoicePayload {
  projectId: number;
  issueDate: string;
  dueDate: string;
  gstRate?: number;
  notes?: string;
  items: InvoiceLineItemPayload[];
}

export interface RecordPaymentPayload {
  amountPaid: number;
  paymentReference?: string;
}

export const invoicesApi = {
  create: (payload: CreateInvoicePayload) =>
    unwrap(api.post('/invoices', payload)) as Promise<InvoiceResponse>,
  update: (id: number, payload: CreateInvoicePayload) =>
    unwrap(api.put(`/invoices/${id}`, payload)) as Promise<InvoiceResponse>,
  list: (params?: {
    status?: InvoiceStatus;
    clientId?: number;
    projectId?: number;
    fromDate?: string;
    toDate?: string;
    search?: string;
    page?: number;
    size?: number;
    sort?: string;
  }) => unwrap(api.get('/invoices', { params })) as Promise<PageResponse<InvoiceResponse>>,
  listByProject: (projectId: number, params?: { page?: number; size?: number; sort?: string }) =>
    unwrap(api.get(`/invoices/project/${projectId}`, { params })) as Promise<PageResponse<InvoiceResponse>>,
  getById: (id: number) => unwrap(api.get(`/invoices/${id}`)) as Promise<InvoiceResponse>,
  issue: (id: number) => unwrap(api.patch(`/invoices/${id}/issue`)) as Promise<InvoiceResponse>,
  recordPayment: (id: number, payload: RecordPaymentPayload) =>
    unwrap(api.post(`/invoices/${id}/payments`, payload)) as Promise<InvoiceResponse>,
  listPayments: (id: number) =>
    unwrap(api.get(`/invoices/${id}/payments`)) as Promise<InvoicePaymentResponse[]>,
  cancel: (id: number) => unwrap(api.patch(`/invoices/${id}/cancel`)) as Promise<InvoiceResponse>,
  downloadPdf: async (id: number, invoiceNumber: string) => {
    const response = await api.get(`/invoices/${id}/pdf`, { responseType: 'blob' });
    downloadBlobFile(response.data, `${invoiceNumber}.pdf`);
  },
};
