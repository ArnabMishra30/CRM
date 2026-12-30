/**
 * Transactional outbox.
 *
 * Producers enqueue an event in the SAME transaction as the state change that
 * caused it (so an event is never emitted for a change that rolled back, and a
 * committed change always has its event). A background drain delivers events
 * with at-least-once semantics; consumers must be idempotent.
 *
 * Idempotency: an optional dedupeKey is UNIQUE, so a retried producer cannot
 * enqueue the same logical event twice — the duplicate insert is swallowed.
 */
import { prisma } from '../database/prismaClient.js';
import { logger } from '../lib/logger.js';
import { dispatchEvent } from '../integrations/dispatcher.js';

const log = logger.child({ module: 'outbox' });
const BASE_BACKOFF_MS = 30_000;
const MAX_BACKOFF_MS = 3_600_000;

/**
 * Enqueue an outbox event. Pass the surrounding transaction client as `tx` to
 * keep it atomic with the originating change.
 */
export async function enqueue(tx, { eventType, aggregateType, aggregateId, payload = {}, dedupeKey, maxAttempts = 10 }) {
  const db = tx ?? prisma;
  try {
    return await db.outboxEvent.create({
      data: { eventType, aggregateType, aggregateId, payload, dedupeKey: dedupeKey ?? null, maxAttempts },
    });
  } catch (err) {
    if (err?.code === 'P2002' && dedupeKey) {
      log.debug({ dedupeKey, eventType }, 'outbox event already enqueued (dedupe)');
      return null;
    }
    throw err;
  }
}

function backoff(attempts) {
  return Math.min(BASE_BACKOFF_MS * 2 ** Math.max(0, attempts - 1), MAX_BACKOFF_MS);
}

/**
 * Process a batch of due PENDING events. Returns counts. A handler that throws
 * DependencyUnavailable (e.g. SAP in stub mode) leaves the event retriable; it
 * is NEVER marked DISPATCHED unless a handler actually delivered it.
 */
export async function drainOutbox({ batchSize = 20 } = {}) {
  const now = new Date();
  const due = await prisma.outboxEvent.findMany({
    where: { status: 'PENDING', availableAt: { lte: now } },
    orderBy: { availableAt: 'asc' },
    take: batchSize,
  });

  let dispatched = 0;
  let deferred = 0;
  let failed = 0;

  for (const event of due) {
    try {
      await dispatchEvent(event);
      await prisma.outboxEvent.update({
        where: { id: event.id },
        data: { status: 'DISPATCHED', dispatchedAt: new Date(), attempts: { increment: 1 }, lastError: null },
      });
      dispatched += 1;
    } catch (err) {
      const attempts = event.attempts + 1;
      const exhausted = attempts >= event.maxAttempts;
      await prisma.outboxEvent.update({
        where: { id: event.id },
        data: {
          attempts,
          lastError: String(err?.message ?? err).slice(0, 1000),
          status: exhausted ? 'FAILED' : 'PENDING',
          availableAt: exhausted ? event.availableAt : new Date(Date.now() + backoff(attempts)),
        },
      });
      if (exhausted) {
        failed += 1;
        log.error({ eventId: event.id, eventType: event.eventType }, 'outbox event failed permanently');
      } else {
        deferred += 1;
        log.warn({ eventId: event.id, eventType: event.eventType, attempts }, 'outbox event deferred for retry');
      }
    }
  }

  return { picked: due.length, dispatched, deferred, failed };
}

/** Operational health of the outbox: counts by status + recent permanent failures. */
export async function outboxStats({ failureLimit = 20 } = {}) {
  const grouped = await prisma.outboxEvent.groupBy({ by: ['status'], _count: { _all: true } });
  const counts = { PENDING: 0, DISPATCHED: 0, FAILED: 0 };
  for (const g of grouped) counts[g.status] = g._count._all;
  const now = new Date();
  const [dueNow, recentFailures] = await Promise.all([
    prisma.outboxEvent.count({ where: { status: 'PENDING', availableAt: { lte: now } } }),
    prisma.outboxEvent.findMany({
      where: { status: 'FAILED' },
      orderBy: { availableAt: 'desc' },
      take: failureLimit,
      // lastError carries our own DependencyUnavailable messages (no secrets).
      select: { id: true, eventType: true, aggregateType: true, attempts: true, maxAttempts: true, lastError: true, availableAt: true, createdAt: true },
    }),
  ]);
  return { counts, dueNow, recentFailures };
}

/**
 * Re-queue a FAILED outbox event for another delivery attempt (authorized ops
 * action). Idempotent: only a FAILED row is affected; a row already PENDING or
 * DISPATCHED is returned unchanged. attempts are preserved so backoff history is
 * not lost, but the row becomes immediately due.
 */
export async function retryEvent(id) {
  const event = await prisma.outboxEvent.findUnique({ where: { id } });
  if (!event) return null;
  if (event.status !== 'FAILED') return event;
  return prisma.outboxEvent.update({
    where: { id },
    data: { status: 'PENDING', availableAt: new Date(), lastError: null },
  });
}
