import { api } from '@/lib/api-client';
import type { Paginated } from '@/types/api';

/** Append-only audit log viewer (backend `/audit`, permission audit:read). */

export interface AuditLog {
  id: string;
  actorUserId?: string | null;
  actorRole?: string | null;
  action: string;
  module: string;
  entityType: string;
  entityId?: string | null;
  outcome?: string | null;
  ip?: string | null;
  requestId?: string | null;
  createdAt: string;
}

export type AuditListParams = {
  page?: number;
  pageSize?: number;
  module?: string;
  entityType?: string;
  entityId?: string;
  actorUserId?: string;
  action?: string;
  from?: string;
  to?: string;
};

export const auditService = {
  list(params?: AuditListParams): Promise<Paginated<AuditLog>> {
    return api.list<AuditLog>('/audit', params);
  },
};

export default auditService;
