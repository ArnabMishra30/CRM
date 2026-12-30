/**
 * Small helper to enqueue an in-app notification through the transactional
 * outbox. Pass the surrounding tx so the notification is atomic with the state
 * change that triggered it. A `dedupeKey` makes the emission idempotent — vital
 * for scheduled sweeps that re-evaluate the same records every tick (they must
 * notify a given condition only once). No-ops when userId is absent, so callers
 * can emit unconditionally without guarding every call site.
 */
import { enqueue } from './outbox.js';

export async function notifyUser(tx, { userId, title, body, category, entityType, entityId, dedupeKey }) {
  if (!userId || !title) return null;
  return enqueue(tx, {
    eventType: 'notification.inapp',
    aggregateType: entityType ?? 'Notification',
    aggregateId: entityId ?? userId,
    payload: { userId, title, body: body ?? null, category: category ?? null, entityType, entityId },
    dedupeKey: dedupeKey ?? undefined,
  });
}

export default notifyUser;
