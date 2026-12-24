import { api, unwrap } from './client';
import type { MeetingResponse, MeetingType } from '../types/erp';

export interface CreateMeetingPayload {
  title: string;
  meetingType?: MeetingType;
  startTime: string;
  endTime: string;
  projectId?: number;
  meetingLink?: string;
  notes?: string;
}

export const meetingsApi = {
  listUpcoming: (params?: { from?: string; to?: string }) =>
    unwrap(api.get('/meetings/upcoming', { params })) as Promise<MeetingResponse[]>,
  create: (payload: CreateMeetingPayload) =>
    unwrap(api.post('/meetings', payload)) as Promise<MeetingResponse>,
  remove: (id: number) => api.delete(`/meetings/${id}`),
};
