/**
 * Integration administration service (read + authorized ops actions).
 *
 * Exposes the honest status of every provider adapter and the health of the
 * transactional outbox. Never returns secret values and never claims a provider
 * is connected unless a live client has actually verified it (none do today).
 */
import { describeIntegrations } from '../../integrations/registry.js';
import { registeredEventTypes } from '../../integrations/dispatcher.js';
import { outboxStats, retryEvent } from '../../events/outbox.js';
import { writeAudit } from '../../lib/audit.js';
import { prisma } from '../../database/prismaClient.js';
import { NotFoundError } from '../../lib/errors.js';

export const integrationService = {
  async status() {
    const providers = describeIntegrations();
    const outbox = await outboxStats();
    return {
      providers,
      handledEventTypes: registeredEventTypes(),
      outbox,
      summary: {
        total: providers.length,
        connected: providers.filter((p) => p.status === 'CONNECTED').length,
        pending: providers.filter((p) => p.status === 'CONFIGURED_PENDING_VERIFICATION').length,
        notConfigured: providers.filter((p) => p.status === 'NOT_CONFIGURED').length,
      },
    };
  },

  async retryOutboxEvent(actor, id) {
    const event = await retryEvent(id);
    if (!event) throw new NotFoundError('Outbox event');
    await writeAudit(prisma, { ...actor, action: 'integration.outbox.retry', module: 'integration', entityType: 'OutboxEvent', entityId: id, afterData: { status: event.status } });
    return event;
  },
};

export default integrationService;
