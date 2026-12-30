/**
 * Audit-log READ service (append-only ledger; writes happen via lib/audit.js).
 * Gated by the sensitive `audit:read` permission at the route. Supports
 * allow-listed filters + pagination. before/after snapshots are included because
 * the writer contract forbids secrets/tokens/OTP codes in them; they carry only
 * safe business-field diffs.
 */
import { prisma } from '../../database/prismaClient.js';

export const auditService = {
  async list({ module, entityType, entityId, actorUserId, action, from, to, page, pageSize }) {
    const where = {};
    if (module) where.module = module;
    if (entityType) where.entityType = entityType;
    if (entityId) where.entityId = entityId;
    if (actorUserId) where.actorUserId = actorUserId;
    if (action) where.action = { contains: action, mode: 'insensitive' };
    if (from || to) {
      where.createdAt = {};
      if (from) where.createdAt.gte = from;
      if (to) where.createdAt.lte = to;
    }
    const [rows, total] = await Promise.all([
      prisma.auditLog.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * pageSize, take: pageSize }),
      prisma.auditLog.count({ where }),
    ]);
    return { rows, total, page, pageSize };
  },
};

export default auditService;
