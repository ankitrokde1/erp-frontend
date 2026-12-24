import { api, unwrap } from './client';
import type { ClientResponse, ClientStatus, PageResponse } from '../types/erp';

export interface ClientPayload {
  clientCode: string;
  companyName: string;
  industry?: string;
  gstTaxId?: string;
  contactPerson: string;
  contactEmail: string;
  contactPhone?: string;
  billingAddress?: string;
  status?: ClientStatus;
  showOnPortfolio?: boolean;
  logoUrl?: string;
  websiteUrl?: string;
  displayOrder?: number;
}

export const clientsApi = {
  list: (params?: { status?: ClientStatus; search?: string; page?: number; size?: number; sort?: string }) =>
    unwrap(api.get('/clients', { params })) as Promise<PageResponse<ClientResponse>>,
  getById: (id: number) => unwrap(api.get(`/clients/${id}`)) as Promise<ClientResponse>,
  create: (payload: ClientPayload) =>
    unwrap(api.post('/clients', payload)) as Promise<ClientResponse>,
  update: (id: number, payload: ClientPayload) =>
    unwrap(api.put(`/clients/${id}`, payload)) as Promise<ClientResponse>,
  remove: (id: number) => api.delete(`/clients/${id}`),
};
