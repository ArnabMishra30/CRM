/** Parts master data: spare parts, product models, BOM, alternates, e-catalogue. */
import { prisma } from '../../database/prismaClient.js';

export const partsRepository = {
  // --- Spare part master -----------------------------------------------------
  findPartById(id, client = prisma) {
    return client.sparePart.findUnique({ where: { id } });
  },
  updatePart(id, data, client = prisma) {
    return client.sparePart.update({ where: { id }, data });
  },

  // --- Product models --------------------------------------------------------
  createModel(data, client = prisma) {
    return client.productModel.create({ data });
  },
  findModelById(id, client = prisma) {
    return client.productModel.findUnique({
      where: { id },
      include: {
        category: { select: { name: true, code: true } },
        brand: { select: { name: true } },
        boms: { where: { isActive: true }, include: { sparePart: { select: { partCode: true, name: true, isDiscontinued: true } } } },
        eCatalogues: { where: { isActive: true } },
      },
    });
  },
  updateModel(id, data, client = prisma) {
    return client.productModel.update({ where: { id }, data });
  },
  async listModels({ where, skip, take, orderBy }, client = prisma) {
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

  // --- BOM -------------------------------------------------------------------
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
  listBomForModel(productModelId, client = prisma) {
    return client.bom.findMany({ where: { productModelId }, include: { sparePart: { select: { partCode: true, name: true, isDiscontinued: true, isActive: true } } }, orderBy: { createdAt: 'asc' } });
  },

  // --- Alternate parts -------------------------------------------------------
  findAlternate(mainPartId, alternatePartId, client = prisma) {
    return client.alternatePart.findUnique({ where: { mainPartId_alternatePartId: { mainPartId, alternatePartId } } });
  },
  createAlternate(data, client = prisma) {
    return client.alternatePart.create({ data, include: { alternatePart: { select: { partCode: true, name: true, isDiscontinued: true } } } });
  },
  findAlternateById(id, client = prisma) {
    return client.alternatePart.findUnique({ where: { id } });
  },
  deleteAlternate(id, client = prisma) {
    return client.alternatePart.delete({ where: { id } });
  },
  listAlternatesForPart(mainPartId, client = prisma) {
    return client.alternatePart.findMany({
      where: { mainPartId },
      include: { alternatePart: { select: { id: true, partCode: true, name: true, isDiscontinued: true, isActive: true } } },
      orderBy: { createdAt: 'asc' },
    });
  },

  // --- E-catalogue -----------------------------------------------------------
  createEcatalogue(data, client = prisma) {
    return client.eCatalogueDocument.create({ data });
  },
  listEcatalogueForModel(productModelId, client = prisma) {
    return client.eCatalogueDocument.findMany({ where: { productModelId }, orderBy: { createdAt: 'desc' } });
  },

  // --- Catalogue search ------------------------------------------------------
  async searchParts({ where, skip, take, orderBy }, client = prisma) {
    const [rows, total] = await Promise.all([
      client.sparePart.findMany({
        where,
        skip,
        take,
        orderBy,
        include: {
          boms: { where: { isActive: true }, include: { productModel: { select: { code: true, name: true } } } },
          alternateAsMain: { where: { isActive: true }, include: { alternatePart: { select: { partCode: true, name: true, isDiscontinued: true } } } },
        },
      }),
      client.sparePart.count({ where }),
    ]);
    return { rows, total };
  },
  async stockTotals(partIds, client = prisma) {
    if (!partIds.length) return {};
    const rows = await client.stockBalance.groupBy({ by: ['sparePartId'], where: { sparePartId: { in: partIds } }, _sum: { quantity: true } });
    const map = {};
    for (const r of rows) map[r.sparePartId] = r._sum.quantity ?? 0;
    return map;
  },
};

export default partsRepository;
