/**
 * Product master data. A finished, sellable product is a ProductModel flagged
 * `sellable=true` carrying commercial attributes (mrp/listPrice, min selling
 * price, max discount, tax config, warranty). Spare parts live in the separate
 * SparePart master; the two are never the same inventory item. Compatibility
 * (which parts fit a product/model) reuses the existing BOM table.
 */
import { prisma } from '../../database/prismaClient.js';

const DETAIL_INCLUDE = {
  category: { select: { id: true, name: true, code: true } },
  brand: { select: { id: true, name: true } },
  division: { select: { id: true, name: true } },
  boms: {
    where: { isActive: true },
    include: { sparePart: { select: { id: true, partCode: true, name: true, salePrice: true, isActive: true, isDiscontinued: true } } },
    orderBy: { createdAt: 'asc' },
  },
  warrantyPolicies: { where: { isActive: true } },
};

export const productRepository = {
  create(data, client = prisma) {
    return client.productModel.create({ data });
  },
  findById(id, client = prisma) {
    return client.productModel.findUnique({ where: { id }, include: DETAIL_INCLUDE });
  },
  findByCode(code, client = prisma) {
    return client.productModel.findUnique({ where: { code }, select: { id: true } });
  },
  update(id, data, client = prisma) {
    return client.productModel.update({ where: { id }, data });
  },
  async list({ where, skip, take, orderBy }, client = prisma) {
    const [rows, total] = await Promise.all([
      client.productModel.findMany({
        where,
        skip,
        take,
        orderBy,
        include: { category: { select: { name: true } }, brand: { select: { name: true } }, _count: { select: { boms: true } } },
      }),
      client.productModel.count({ where }),
    ]);
    return { rows, total };
  },

  // --- Compatibility (BOM) ---------------------------------------------------
  findBom(productModelId, sparePartId, client = prisma) {
    return client.bom.findUnique({ where: { productModelId_sparePartId: { productModelId, sparePartId } } });
  },
  createBom(data, client = prisma) {
    return client.bom.create({ data, include: { sparePart: { select: { partCode: true, name: true } } } });
  },
  findBomById(id, client = prisma) {
    return client.bom.findUnique({ where: { id } });
  },
  deleteBom(id, client = prisma) {
    return client.bom.delete({ where: { id } });
  },
  findPartById(id, client = prisma) {
    return client.sparePart.findUnique({ where: { id }, select: { id: true, isDiscontinued: true } });
  },
};

export default productRepository;
