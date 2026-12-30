/** Challan data access (gate passes: RGP/NRGP, defective-out, issue, transfer, return). */
import { prisma } from '../../database/prismaClient.js';

const LINE_INCLUDE = { sparePart: { select: { partCode: true, name: true } } };
const FULL_INCLUDE = {
  lines: { include: LINE_INCLUDE },
  fromLocation: { select: { code: true, name: true, branchId: true, type: true } },
  toLocation: { select: { code: true, name: true, branchId: true, type: true } },
};

export const challanRepository = {
  create(data, client = prisma) {
    return client.challan.create({ data, include: FULL_INCLUDE });
  },
  findById(id, client = prisma) {
    return client.challan.findUnique({ where: { id }, include: FULL_INCLUDE });
  },
  update(id, data, client = prisma) {
    return client.challan.update({ where: { id }, data, include: FULL_INCLUDE });
  },
  async list({ where, skip, take }, client = prisma) {
    const [rows, total] = await Promise.all([
      client.challan.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        include: {
          fromLocation: { select: { code: true, name: true } },
          toLocation: { select: { code: true, name: true } },
          _count: { select: { lines: true } },
        },
      }),
      client.challan.count({ where }),
    ]);
    return { rows, total };
  },
  listAll(where, client = prisma) {
    return client.challan.findMany({
      where,
      orderBy: { dispatchedAt: 'asc' },
      include: {
        fromLocation: { select: { code: true, name: true } },
        toLocation: { select: { code: true, name: true } },
        _count: { select: { lines: true } },
      },
    });
  },
};

export default challanRepository;
