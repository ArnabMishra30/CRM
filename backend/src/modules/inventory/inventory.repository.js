/**
 * Inventory data access: locations, spare parts, the append-only movement
 * ledger, balances (maintained ONLY from the ledger), and reconciliations.
 */
import { prisma } from '../../database/prismaClient.js';

export const inventoryRepository = {
  // --- Locations -------------------------------------------------------------
  findLocationById(id, client = prisma) {
    return client.inventoryLocation.findUnique({ where: { id } });
  },
  createLocation(data, client = prisma) {
    return client.inventoryLocation.create({ data });
  },
  listLocations(where, client = prisma) {
    return client.inventoryLocation.findMany({ where, orderBy: { code: 'asc' } });
  },

  // --- Spare parts -----------------------------------------------------------
  createSparePart(data, client = prisma) {
    return client.sparePart.create({ data });
  },
  findSparePartById(id, client = prisma) {
    return client.sparePart.findUnique({ where: { id } });
  },
  async listSpareParts({ where, skip, take, orderBy }, client = prisma) {
    const [rows, total] = await Promise.all([
      client.sparePart.findMany({ where, skip, take, orderBy }),
      client.sparePart.count({ where }),
    ]);
    return { rows, total };
  },

  // --- Balances --------------------------------------------------------------
  findBalance({ inventoryLocationId, storageBinId, sparePartId, condition }, client = prisma) {
    return client.stockBalance.findFirst({
      where: { inventoryLocationId, storageBinId: storageBinId ?? null, sparePartId, condition },
    });
  },
  createBalance(data, client = prisma) {
    return client.stockBalance.create({ data });
  },
  // Optimistic-concurrency update: only succeeds if version is unchanged.
  updateBalanceVersioned(id, version, quantity, client = prisma) {
    return client.stockBalance.updateMany({
      where: { id, version },
      data: { quantity, version: { increment: 1 } },
    });
  },
  listBalances(where, client = prisma) {
    return client.stockBalance.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      include: { sparePart: { select: { partCode: true, name: true } }, location: { select: { code: true, name: true } } },
    });
  },

  // --- Movements (append-only) ----------------------------------------------
  createMovement(data, client = prisma) {
    return client.stockMovement.create({ data });
  },
  async listMovements({ where, skip, take }, client = prisma) {
    const [rows, total] = await Promise.all([
      client.stockMovement.findMany({ where, skip, take, orderBy: { occurredAt: 'desc' } }),
      client.stockMovement.count({ where }),
    ]);
    return { rows, total };
  },

  // --- Reconciliation --------------------------------------------------------
  createReconciliation(data, client = prisma) {
    return client.stockReconciliation.create({ data });
  },
  findReconciliationById(id, client = prisma) {
    return client.stockReconciliation.findUnique({ where: { id }, include: { lines: true } });
  },
  updateReconciliation(id, data, client = prisma) {
    return client.stockReconciliation.update({ where: { id }, data });
  },
  createReconciliationLine(data, client = prisma) {
    return client.stockReconciliationLine.create({ data });
  },
  updateReconciliationLine(id, data, client = prisma) {
    return client.stockReconciliationLine.update({ where: { id }, data });
  },
  async listReconciliations({ where, skip, take }, client = prisma) {
    const [rows, total] = await Promise.all([
      client.stockReconciliation.findMany({
        where,
        skip,
        take,
        orderBy: { startedAt: 'desc' },
        include: {
          location: { select: { code: true, name: true, branchId: true } },
          _count: { select: { lines: true } },
        },
      }),
      client.stockReconciliation.count({ where }),
    ]);
    return { rows, total };
  },

  // --- Part requests (read) --------------------------------------------------
  async listPartRequests({ where, skip, take }, client = prisma) {
    const [rows, total] = await Promise.all([
      client.partRequest.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        include: {
          sparePart: { select: { partCode: true, name: true } },
          complaint: { select: { complaintNo: true, branchId: true, status: true } },
        },
      }),
      client.partRequest.count({ where }),
    ]);
    return { rows, total };
  },
};

export default inventoryRepository;
