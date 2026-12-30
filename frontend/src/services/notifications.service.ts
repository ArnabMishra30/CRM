import { api } from '@/lib/api-client';
import type { Paginated } from '@/types/api';

/** In-app notifications for the authenticated user (backend `/notifications`). */

export interface Notification {
  id: string;
  channel: string;
  status: 'PENDING' | 'SENT' | 'READ' | 'FAILED';
  title: string;
  body?: string | null;
  category?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  sentAt?: string | null;
  readAt?: string | null;
  createdAt: string;
}

export const notificationsService = {
  list(params?: { page?: number; pageSize?: number; status?: string }): Promise<Paginated<Notification>> {
    return api.list<Notification>('/notifications', params);
  },
  async unreadCount(): Promise<number> {
    const data = await api.get<{ unread: number }>('/notifications/unread-count');
    return data?.unread ?? 0;
  },
  markRead(id: string) {
    return api.post(`/notifications/${id}/read`, {});
  },
  markAllRead() {
    return api.post('/notifications/read-all', {});
  },
};

export default notificationsService;
