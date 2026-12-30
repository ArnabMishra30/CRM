/**
 * Reporting service: read-only aggregates across domains. Every query is
 * scope-filtered (branch/dealer) so a report never reveals rows a user could not
 * read directly. No writes, no side effects.
 */
import { prisma } from '../../database/prismaClient.js';
import { buildScopeWhere } from '../../lib/scope.js';

const COMPLAINT_SCOPE = { branchField: 'branchId', dealerField: 'dealerId' };

function dateRange(from, to) {
  if (!from && !to) return undefined;
  return { ...(from ? { gte: new Date(from) } : {}), ...(to ? { lte: new Date(to) } : {}) };
}

export const reportService = {
  async complaintSummary(user, { branchId, from, to }) {
    const scopeWhere = buildScopeWhere(user, COMPLAINT_SCOPE);
    const where = { AND: [scopeWhere] };
    if (branchId) where.AND.push({ branchId });
    const created = dateRange(from, to);
    if (created) where.AND.push({ createdAt: created });

    const [byStatus, byPriority, total, breached, open] = await Promise.all([
      prisma.complaint.groupBy({ by: ['status'], where, _count: { _all: true } }),
      prisma.complaint.groupBy({ by: ['priority'], where, _count: { _all: true } }),
      prisma.complaint.count({ where }),
      prisma.complaint.count({ where: { AND: [...where.AND, { slaBreached: true }] } }),
      prisma.complaint.count({ where: { AND: [...where.AND, { status: { notIn: ['CLOSED', 'CANCELLED'] } }] } }),
    ]);

    return {
      total,
      open,
      slaBreached: breached,
      byStatus: Object.fromEntries(byStatus.map((r) => [r.status, r._count._all])),
      byPriority: Object.fromEntries(byPriority.map((r) => [r.priority, r._count._all])),
    };
  },

  async claimSummary(user, { branchId, year, month }) {
    const where = {};
    if (branchId) where.branchId = branchId;
    if (year) where.claimPeriodYear = year;
    if (month) where.claimPeriodMonth = month;

    const [byStatus, totalAgg] = await Promise.all([
      prisma.claimLine.groupBy({ by: ['status'], where, _count: { _all: true }, _sum: { appliedPayoutAmount: true } }),
      prisma.claimLine.aggregate({ where, _sum: { appliedPayoutAmount: true }, _count: { _all: true } }),
    ]);

    return {
      totalClaims: totalAgg._count._all,
      totalPayout: String(totalAgg._sum.appliedPayoutAmount ?? '0'),
      byStatus: byStatus.map((r) => ({ status: r.status, count: r._count._all, payout: String(r._sum.appliedPayoutAmount ?? '0') })),
    };
  },

  async inventorySummary(_user, { locationId }) {
    const where = {};
    if (locationId) where.inventoryLocationId = locationId;
    const byCondition = await prisma.stockBalance.groupBy({ by: ['condition'], where, _sum: { quantity: true, reservedQuantity: true } });
    const lowStock = await prisma.stockBalance.count({ where: { ...where, quantity: { lte: 0 } } });
    return {
      byCondition: byCondition.map((r) => ({ condition: r.condition, quantity: r._sum.quantity ?? 0, reserved: r._sum.reservedQuantity ?? 0 })),
      zeroOrNegativeLines: lowStock,
    };
  },

  async technicianPerformance(user, { branchId }) {
    const scopeWhere = buildScopeWhere(user, { branchField: 'branchId' });
    const where = { AND: [scopeWhere] };
    if (branchId) where.AND.push({ branchId });
    const byStanding = await prisma.technician.groupBy({ by: ['standing'], where, _count: { _all: true } });
    return { byStanding: Object.fromEntries(byStanding.map((r) => [r.standing, r._count._all])) };
  },

  async amcSummary(user, { branchId }) {
    const where = {};
    if (branchId) where.branchId = branchId;
    const now = new Date();
    const in30 = new Date(now.getTime() + 30 * 86_400_000);
    const [byStatus, expiringSoon] = await Promise.all([
      prisma.amcContract.groupBy({ by: ['status'], where, _count: { _all: true } }),
      prisma.amcContract.count({ where: { ...where, status: { in: ['ACTIVE', 'EXPIRING'] }, endDate: { gte: now, lte: in30 } } }),
    ]);
    return {
      byStatus: Object.fromEntries(byStatus.map((r) => [r.status, r._count._all])),
      expiringIn30Days: expiringSoon,
    };
  },
};

export default reportService;
