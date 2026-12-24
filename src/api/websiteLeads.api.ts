import { api, unwrap } from './client';
import type {
  ClientStatus,
  PageResponse,
  WebsiteLeadResponse,
  WebsiteLeadStatus,
} from '../types/erp';

export interface UpdateWebsiteLeadPayload {
  status?: WebsiteLeadStatus;
  internalNotes?: string;
}

export interface ConvertLeadPayload {
  clientCode?: string;
  gstTaxId?: string;
  billingAddress?: string;
  status?: ClientStatus;
  showOnPortfolio?: boolean;
  websiteUrl?: string;
  internalNotes?: string;
}

export const websiteLeadsApi = {
  list: (params?: { status?: WebsiteLeadStatus; search?: string; page?: number; size?: number; sort?: string }) =>
    unwrap(api.get('/website-leads', { params })) as Promise<PageResponse<WebsiteLeadResponse>>,
  getById: (id: number) => unwrap(api.get(`/website-leads/${id}`)) as Promise<WebsiteLeadResponse>,
  update: (id: number, payload: UpdateWebsiteLeadPayload) =>
    unwrap(api.patch(`/website-leads/${id}`, payload)) as Promise<WebsiteLeadResponse>,
  convert: (id: number, payload?: ConvertLeadPayload) =>
    unwrap(api.post(`/website-leads/${id}/convert`, payload || {})) as Promise<WebsiteLeadResponse>,
  remove: (id: number) => api.delete(`/website-leads/${id}`),
};
