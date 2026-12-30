/** Commission rules (config) and commission entries (append-only ledger). */
import { prisma } from '../../database/prismaClient.js';

export const commissionRepository = {
  // --- Rules -----------------------------------------------------------------
  createRule(data, client = prisma) {
    return client.commissionRule.create({ data });
  },
  findRuleById(id, client = prisma) {
    return client.commissionRule.findUnique({ where: { id } });
  },
  updateRule(id, data, client = prisma) {
    return client.commissionRule.update({ where: { id }, data });
  },
  listActiveRules(client = prisma) {
    return client.commissionRule.findMany({ where: { isActive: true } });
  },
  maxVersionForName(name, client = prisma) {
    return client.commissionRule.aggregate({ where: { name }, _max: { version: true } });
  },
  async listRules({ where, skip, take, orderBy }, client = prisma) {
    const [rows, total] = await Promise.all([
      client.commissionRule.findMany({ where, skip, take, orderBy }),
      client.commissionRule.count({ where }),
    ]);
    return { rows, total };
  },

  // --- Entries (ledger) ------------------------------------------------------
  createEntry(data, client = prisma) {
    return client.commissionEntry.create({ data });
  },
  findEntryById(id, client = prisma) {
    return client.commissionEntry.findUnique({ where: { id } });
  },
  updateEntry(id, data, client = prisma) {
    return client.commissionEntry.update({ where: { id }, data });
  },
  findEntriesForSale(saleId, client = prisma) {
    return client.commissionEntry.findMany({ where: { saleId } });
  },
  findReversalFor(entryId, client = prisma) {
    return client.commissionEntry.findUnique({ where: { reversalOfId: entryId } });
  },
  /** Idempotency: an earning's source event stamps a unique transactionRef. */
  findEntryByTransactionRef(transactionRef, client = prisma) {
    if (!transactionRef) return null;
    return client.commissionEntry.findUnique({ where: { transactionRef } });
  },
  /** Earnings for a technician with earnedAt in [from, to). Optional status/consolidation filters. */
  listEntriesForTechnicianInRange({ technicianId, from, to, statuses, onlyUnconsolidated }, client = prisma) {
    const where = { technicianId, earnedAt: { gte: from, lt: to } };
    if (statuses?.length) where.status = { in: statuses };
    if (onlyUnconsolidated) where.payrollStatementId = null;
    return client.commissionEntry.findMany({ where, orderBy: { earnedAt: 'asc' } });
  },
  /** Sum of positive earning amounts (optionally by category) for target achievement. */
  async sumEarningsForTechnicianInRange({ technicianId, from, to, categories }, client = prisma) {
    const where = { technicianId, earnedAt: { gte: from, lt: to }, amount: { gt: 0 }, status: { notIn: ['REVERSED', 'HELD'] } };
    if (categories?.length) where.category = { in: categories };
    const agg = await client.commissionEntry.aggregate({ where, _sum: { amount: true } });
    return agg._sum.amount ?? 0;
  },
  /** Stamp the consolidation link + mark earnings PAID when a statement is locked. */
  markEntriesConsolidated(entryIds, { payrollStatementId, status, paidAt }, client = prisma) {
    if (!entryIds?.length) return { count: 0 };
    const data = { payrollStatementId };
    if (status) data.status = status;
    if (paidAt) data.paidAt = paidAt;
    return client.commissionEntry.updateMany({ where: { id: { in: entryIds } }, data });
  },
  summaryByCategory(where, client = prisma) {
    return client.commissionEntry.groupBy({ by: ['category'], where, _sum: { amount: true }, _count: { _all: true } });
  },
  async listEntries({ where, skip, take, orderBy }, client = prisma) {
    const [rows, total] = await Promise.all([
      client.commissionEntry.findMany({ where, skip, take, orderBy }),
      client.commissionEntry.count({ where }),
    ]);
    return { rows, total };
  },
  async summary(where, client = prisma) {
    const rows = await client.commissionEntry.groupBy({ by: ['status'], where, _sum: { amount: true }, _count: { _all: true } });
    return rows.map((r) => ({ status: r.status, total: r._sum.amount ?? 0, count: r._count._all }));
  },

  // --- Scope helpers (technician visibility) ---------------------------------
  technicianByUserId(userId, client = prisma) {
    return client.technician.findUnique({ where: { userId }, select: { id: true, branchId: true } });
  },
  async technicianIdsForBranches(branchIds, client = prisma) {
    if (!branchIds || branchIds.length === 0) return [];
    const rows = await client.technician.findMany({ where: { branchId: { in: branchIds } }, select: { id: true } });
    return rows.map((r) => r.id);
  },

  // --- Cross-module helpers for earning generation ---------------------------
  /** Map a soldByUserId (AMC / sale) to a Technician; null when the seller is not a technician. */
  technicianByUserIdFull(userId, client = prisma) {
    if (!userId) return null;
    return client.technician.findUnique({ where: { userId }, select: { id: true, branchId: true } });
  },
  /** The complaint's service category (SERVICE rules match it via the rule's categoryId dimension). */
  async categoryForComplaint(complaintId, client = prisma) {
    const c = await client.complaint.findUnique({ where: { id: complaintId }, select: { serviceCategoryId: true } });
    return c?.serviceCategoryId ?? null;
  },
  /** A clawback deduction created when an already-paid earning is reversed. */
  createTechnicianDeduction(data, client = prisma) {
    return client.technicianDeduction.create({ data });
  },
};

export default commissionRepository;
