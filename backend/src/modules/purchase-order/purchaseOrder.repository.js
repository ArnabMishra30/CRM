/** Purchase-order data access. Received quantities are DERIVED from the stock ledger. */
import { prisma } from '../../database/prismaClient.js';

const FULL_INCLUDE = {
  lines: { include: { sparePart: { select: { partCode: true, name: true } } } },
  branch: { select: { name: true, code: true } },
  location: { select: { code: true, name: true, branchId: true } },
};

export const purchaseOrderRepository = {
  create(data, client = prisma) {
    return client.purchaseOrder.create({ data, include: FULL_INCLUDE });
  },
  findById(id, client = prisma) {
    return client.purchaseOrder.findUnique({ where: { id }, include: FULL_INCLUDE });
  },
  update(id, data, client = prisma) {
    return client.purchaseOrder.update({ where: { id }, data, include: FULL_INCLUDE });
  },
  async list({ where, skip, take }, client = prisma) {
    const [rows, total] = await Promise.all([
      client.purchaseOrder.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        include: {
          branch: { select: { name: true, code: true } },
          location: { select: { code: true, name: true } },
          _count: { select: { lines: true } },
        },
      }),
      client.purchaseOrder.count({ where }),
    ]);
    return { rows, total };
  },
  /** Qty already received per part for this PO, derived from INWARD ledger movements. */
  async receivedByPart(poId, client = prisma) {
    const rows = await client.stockMovement.groupBy({
      by: ['sparePartId'],
      where: { type: 'INWARD', referenceType: 'PO', referenceId: poId },
      _sum: { quantity: true },
    });
    const map = {};
    for (const r of rows) map[r.sparePartId] = r._sum.quantity ?? 0;
    return map;
  },
  listForReport({ where }, client = prisma) {
    return client.purchaseOrder.findMany({
      where,
      orderBy: { poDate: 'desc' },
      include: {
        lines: { include: { sparePart: { select: { partCode: true, name: true } } } },
        location: { select: { code: true, name: true } },
      },
    });
  },
};

export default purchaseOrderRepository;
