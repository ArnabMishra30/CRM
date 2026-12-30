/**
 * Outbox event dispatcher: routes an event type to a handler.
 *
 * Handlers must be idempotent (an event may be delivered more than once). A
 * handler that cannot complete because an external system is unavailable throws
 * DependencyUnavailableError; the outbox then retries with backoff and never
 * marks the event delivered.
 *
 * What is actually implemented vs stubbed:
 *   - notification.* (IN_APP)  -> IMPLEMENTED (writes a Notification row).
 *   - notification.* (SMS/EMAIL/PUSH) -> stubbed (no provider wired); throws.
 *   - sap.*                    -> stubbed via sapClient (SAP not live); throws.
 */
import { prisma } from '../database/prismaClient.js';
import { logger } from '../lib/logger.js';
import { sapClient } from './sap/sapClient.js';
import { DependencyUnavailableError } from '../lib/errors.js';

const log = logger.child({ module: 'dispatcher' });

const handlers = {
  // Internal in-app notification: fully functional (no external provider).
  'notification.inapp': async (event) => {
    const { userId, title, body, category, entityType, entityId } = event.payload;
    if (!userId || !title) throw new Error('notification.inapp requires userId and title');
    await prisma.notification.create({
      data: { userId, channel: 'IN_APP', title, body: body ?? null, category: category ?? null, entityType, entityId },
    });
  },

  // External notification channels are not wired to a provider in this build.
  'notification.sms': () => {
    throw new DependencyUnavailableError('SMS provider is not configured (stub)');
  },
  'notification.email': () => {
    throw new DependencyUnavailableError('Email provider is not configured (stub)');
  },

  // SAP document flows — not live.
  'sap.inward.post': (event) => sapClient.postInwardDocument(event.payload),
  'sap.invoice.post': (event) => sapClient.postInvoice(event.payload),
};

export async function dispatchEvent(event) {
  const handler = handlers[event.eventType];
  if (!handler) {
    // Unknown event types are a producer bug; fail permanently after retries,
    // but log loudly so they are noticed rather than silently dropped.
    log.error({ eventType: event.eventType, eventId: event.id }, 'no handler for outbox event type');
    throw new Error(`No handler registered for event type "${event.eventType}"`);
  }
  await handler(event);
}

export function registeredEventTypes() {
  return Object.keys(handlers);
}
