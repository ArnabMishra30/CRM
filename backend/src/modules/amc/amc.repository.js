/**
 * AMC data access: plans, leads, orders (+lines), slab stock (balance + ledger),
 * contracts (+products, status history).
 */
import { prisma } from '../../database/prismaClient.js';

export const amcRepository = {
  // Plans
  findPlanById(id, client = prisma) {
    return client.amcPlan.findUnique({ where: { id } });
  },
  listPlans(where, client = prisma) {
    return client.amcPlan.findMany({ where, orderBy: { code: 'asc' } });
  },

  // Leads
  createLead(data, client = prisma) {
    return client.amcLead.create({ data });
  },
  findLeadById(id, client = prisma) {
    return client.amcLead.findUnique({ where: { id } });
  },
  updateLead(id, data, client = prisma) {
    return client.amcLead.update({ where: { id }, data });
  },
  async listLeads({ where, skip, take }, client = prisma) {
    const [rows, total] = await Promise.all([
      client.amcLead.findMany({ where, skip, take, orderBy: { createdAt: 'desc' } }),
      client.amcLead.count({ where }),
    ]);
    return { rows, total };
  },

  // Orders
  createOrder(data, client = prisma) {
    return client.amcOrder.create({ data });
  },
  createOrderLine(data, client = prisma) {
    return client.amcOrderLine.create({ data });
  },
  findOrderById(id, client = prisma) {
    return client.amcOrder.findUnique({ where: { id }, include: { lines: true } });
  },
  updateOrder(id, data, client = prisma) {
    return client.amcOrder.update({ where: { id }, data });
  },
  async listOrders({ where, skip, take }, client = prisma) {
    const [rows, total] = await Promise.all([
      client.amcOrder.findMany({ where, skip, take, orderBy: { orderedAt: 'desc' }, include: { lines: true } }),
      client.amcOrder.count({ where }),
    ]);
    return { rows, total };
  },

  // Slab stock
  findStockBalance(branchId, amcPlanId, client = prisma) {
    return client.amcStockBalance.findUnique({ where: { branchId_amcPlanId: { branchId, amcPlanId } } });
  },
  incrementStock(branchId, amcPlanId, qty, client = prisma) {
    return client.amcStockBalance.upsert({
      where: { branchId_amcPlanId: { branchId, amcPlanId } },
      create: { branchId, amcPlanId, availableQty: qty },
      update: { availableQty: { increment: qty } },
    });
  },
  // Conditional (atomic) decrement — only succeeds if enough is available.
  decrementStockIfAvailable(branchId, amcPlanId, qty, client = prisma) {
    return client.amcStockBalance.updateMany({
      where: { branchId, amcPlanId, availableQty: { gte: qty } },
      data: { availableQty: { decrement: qty } },
    });
  },
  createStockMovement(data, client = prisma) {
    return client.amcStockMovement.create({ data });
  },

  // Contracts
  createContract(data, client = prisma) {
    return client.amcContract.create({ data });
  },
  findContractById(id, client = prisma) {
    return client.amcContract.findUnique({ where: { id }, include: { products: true, statusHistory: { orderBy: { changedAt: 'asc' } } } });
  },
  updateContract(id, data, client = prisma) {
    return client.amcContract.update({ where: { id }, data });
  },
  addContractProduct(data, client = prisma) {
    return client.amcContractProduct.create({ data });
  },
  addContractHistory(data, client = prisma) {
    return client.amcStatusHistory.create({ data });
  },
  async listContracts({ where, skip, take }, client = prisma) {
    const [rows, total] = await Promise.all([
      client.amcContract.findMany({ where, skip, take, orderBy: { createdAt: 'desc' } }),
      client.amcContract.count({ where }),
    ]);
    return { rows, total };
  },

  /** Contracts currently covering a customer at `now` (ACTIVE/EXPIRING, in window). */
  findActiveContractsForCustomer(customerId, now, client = prisma) {
    return client.amcContract.findMany({
      where: { customerId, status: { in: ['ACTIVE', 'EXPIRING'] }, startDate: { lte: now }, endDate: { gte: now } },
      include: { amcPlan: true, products: true },
      orderBy: { endDate: 'desc' },
    });
  },

  /** Contracts expiring between now and `windowEnd` (for upcoming-expiry tracking). */
  async listExpiringContracts({ now, windowEnd, skip, take }, client = prisma) {
    const where = { status: { in: ['ACTIVE', 'EXPIRING'] }, endDate: { gte: now, lte: windowEnd } };
    const [rows, total] = await Promise.all([
      client.amcContract.findMany({ where, skip, take, orderBy: { endDate: 'asc' }, include: { amcPlan: { select: { name: true, code: true } }, customer: { select: { fullName: true, customerCode: true } } } }),
      client.amcContract.count({ where }),
    ]);
    return { rows, total };
  },
};

export default amcRepository;
