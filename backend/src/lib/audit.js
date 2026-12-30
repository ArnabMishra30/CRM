/**
 * Append-only audit writer.
 *
 * Every security- or business-significant operation records an AuditLog row.
 * Rows are INSERT-only; the database additionally revokes UPDATE/DELETE from the
 * app role (prisma/sql/revoke-ledger-writes.sql), so this is tamper-evident at
 * two layers.
 *
 * Tamper-evidence chain (Prompt 3.1): each row carries rowHash = sha256 over its
 * canonical content plus the previous row's rowHash, forming a hash chain. A
 * broken link reveals insertion/deletion/edit. The chain is computed inside the
 * caller's transaction when one is passed, so the audit row commits atomically
 * with the operation it describes.
 *
 * Concurrency note (documented limitation, D-22): the chain is a single global
 * sequence read-then-write; under highly concurrent writes two rows can share a
 * prevHash. That is detectable (a fork in the chain) and acceptable for
 * tamper-evidence; strict gap-free ordering would require a serialized writer,
 * which is a deliberate future hardening, not silently assumed here.
 *
 * Secrets, passwords, tokens and OTP codes must NEVER be placed in before/after
 * data by callers; this module does not inspect payloads, so callers are
 * responsible for passing already-safe snapshots.
 */
import { createHash } from 'node:crypto';
import { prisma } from '../database/prismaClient.js';

function canonical(row) {
  // Stable field ordering so the hash is reproducible for verification.
  return JSON.stringify({
    actorUserId: row.actorUserId ?? null,
    actorRole: row.actorRole ?? null,
    action: row.action,
    module: row.module,
    entityType: row.entityType,
    entityId: row.entityId ?? null,
    beforeData: row.beforeData ?? null,
    afterData: row.afterData ?? null,
    scopeContext: row.scopeContext ?? null,
    outcome: row.outcome ?? 'ALLOWED',
    createdAtBucket: null, // createdAt is DB-assigned; excluded for determinism
  });
}

/**
 * Write one audit row.
 * @param client  prisma client OR a transaction client (pass the tx to make the
 *                audit atomic with the operation).
 * @param entry   { actorUserId?, actorRole?, action, module, entityType,
 *                  entityId?, beforeData?, afterData?, scopeContext?, ip?,
 *                  userAgent?, requestId?, outcome? }
 */
export async function writeAudit(client, entry) {
  const db = client ?? prisma;
  const prev = await db.auditLog.findFirst({
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: { rowHash: true },
  });
  const prevHash = prev?.rowHash ?? null;
  const rowHash = createHash('sha256')
    .update(canonical(entry))
    .update(prevHash ?? 'GENESIS')
    .digest('hex');

  return db.auditLog.create({
    data: {
      actorUserId: entry.actorUserId ?? null,
      actorRole: entry.actorRole ?? null,
      action: entry.action,
      module: entry.module,
      entityType: entry.entityType,
      entityId: entry.entityId ?? null,
      beforeData: entry.beforeData ?? undefined,
      afterData: entry.afterData ?? undefined,
      scopeContext: entry.scopeContext ?? undefined,
      ip: entry.ip ?? null,
      userAgent: entry.userAgent ?? null,
      requestId: entry.requestId ?? null,
      outcome: entry.outcome ?? 'ALLOWED',
      rowHash,
      prevHash,
    },
  });
}

/**
 * Build the standard audit fields from the request so controllers/services can
 * attach actor + correlation context without re-reading req everywhere.
 */
export function auditContextFromRequest(req) {
  return {
    actorUserId: req.user?.id ?? null,
    actorRole: req.user?.primaryRoleKey ?? null,
    ip: req.ip,
    userAgent: req.headers?.['user-agent'] ?? null,
    requestId: req.res?.locals?.requestId ?? null,
  };
}
