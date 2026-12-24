import { api, unwrap } from './client';
import type { SupportSlaPolicyResponse } from '../types/erp';

export const supportApi = {
  getSlaPolicies: () =>
    unwrap(api.get('/support/sla-policies')) as Promise<SupportSlaPolicyResponse[]>,
};
