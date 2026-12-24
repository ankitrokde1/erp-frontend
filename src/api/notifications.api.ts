import { api, unwrap } from './client';
import type { NotificationResponse, PageResponse } from '../types/erp';

export const notificationsApi = {
  list: (params?: { unreadOnly?: boolean; page?: number; size?: number }) =>
    unwrap(api.get('/notifications', { params })) as Promise<PageResponse<NotificationResponse>>,
  getUnreadCount: () =>
    unwrap(api.get('/notifications/unread-count')) as Promise<{ unreadCount: number }>,
  markRead: (id: number) => api.patch(`/notifications/${id}/read`),
  markAllRead: () => api.patch('/notifications/read-all'),
};
