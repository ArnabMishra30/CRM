/**
 * Integration administration service (admin-only). Reports honest provider
 * status (never "connected" unless verified) and outbox health, and re-queues
 * failed outbox events. No secret values are ever returned by the backend.
 */
import { api } from '@/lib/api-client';

export type IntegrationStatusValue = 'NOT_CONFIGURED' | 'CONFIGURED_PENDING_VERIFICATION' | 'CONNECTED';

export interface IntegrationProvider {
  key: string;
  label: string;
  category: string;
  provider: string;
  status: IntegrationStatusValue;
  liveImplemented: boolean;
  channels: string[];
  requiredSettings: string[];
  missingSettings: string[];
  note: string;
}

export interface OutboxFailure {
  id: string;
  eventType: string;
  aggregateType: string;
  attempts: number;
  maxAttempts: number;
  lastError: string | null;
  availableAt: string;
  createdAt: string;
}

export interface IntegrationStatus {
  providers: IntegrationProvider[];
  handledEventTypes: string[];
  outbox: {
    counts: { PENDING: number; DISPATCHED: number; FAILED: number };
    dueNow: number;
    recentFailures: OutboxFailure[];
  };
  summary: { total: number; connected: number; pending: number; notConfigured: number };
}

export const integrationsService = {
  status: () => api.get<IntegrationStatus>('/integrations'),
  retryOutbox: (id: string) => api.post<OutboxFailure>(`/integrations/outbox/${encodeURIComponent(id)}/retry`),
};

export default integrationsService;
