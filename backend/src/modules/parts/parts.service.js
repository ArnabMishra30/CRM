/**
 * Parts master-data management: part master, model master, BOM, alternate parts,
 * discontinued parts and the e-catalogue. This is global reference data (not
 * branch-scoped); access is permission-gated (inventory:read / inventory:write)
 * and every mutation is audited. Historical records are preserved — a part is
 * marked discontinued (flag + timestamp), never deleted.
 */
import { prisma } from '../../database/prismaClient.js';
import { partsRepository } from './parts.repository.js';
import { writeAudit } from '../../lib/audit.js';
import { resolvePaging } from '../../lib/pagination.js';
import { validateOffer } from '../product/product.service.js';
import { NotFoundError, RuleViolationError } from '../../lib/errors.js';

export const partsService = {
  // --- Part master -----------------------------------------------------------
  async getPart(id) {
    const part = await partsRepository.findPartById(id);
    if (!part) throw new NotFoundError('Spare part');
    const alternates = await partsRepository.listAlternatesForPart(id);
    return { ...part, alternates };
  },

  async updatePart(actor, id, patch) {
    const part = await partsRepository.findPartById(id);
    if (!part) throw new NotFoundError('Spare part');
    // Validate the standing discount against the (possibly updated) sale price.
    validateOffer({ salePrice: patch.salePrice ?? part.salePrice, offerDiscountType: patch.offerDiscountType ?? part.offerDiscountType, offerDiscountValue: patch.offerDiscountValue ?? part.offerDiscountValue });
    return prisma.$transaction(async (tx) => {
      const updated = await partsRepository.updatePart(id, patch, tx);
      await writeAudit(tx, { ...actor, action: 'part.update', module: 'inventory', entityType: 'SparePart', entityId: id, afterData: patch });
      return updated;
    });
  },

  async discontinuePart(actor, id, { note } = {}) {
    const part = await partsRepository.findPartById(id);
    if (!part) throw new NotFoundError('Spare part');
    if (part.isDiscontinued) throw new RuleViolationError('Part is already discontinued');
    return prisma.$transaction(async (tx) => {
      const updated = await partsRepository.updatePart(id, { isDiscontinued: true, discontinuedAt: new Date(), discontinuedNote: note ?? null }, tx);
      await writeAudit(tx, { ...actor, action: 'part.discontinue', module: 'inventory', entityType: 'SparePart', entityId: id, afterData: { note: note ?? null } });
      return updated;
    });
  },

  async restorePart(actor, id) {
    const part = await partsRepository.findPartById(id);
    if (!part) throw new NotFoundError('Spare part');
    if (!part.isDiscontinued) throw new RuleViolationError('Part is not discontinued');
    return prisma.$transaction(async (tx) => {
      const updated = await partsRepository.updatePart(id, { isDiscontinued: false, discontinuedAt: null, discontinuedNote: null }, tx);
      await writeAudit(tx, { ...actor, action: 'part.restore', module: 'inventory', entityType: 'SparePart', entityId: id });
      return updated;
    });
  },

  // --- Model master ----------------------------------------------------------
  async createModel(actor, input) {
    return prisma.$transaction(async (tx) => {
      const model = await partsRepository.createModel(input, tx);
      await writeAudit(tx, { ...actor, action: 'model.create', module: 'inventory', entityType: 'ProductModel', entityId: model.id, afterData: { code: model.code } });
      return model;
    });
  },

  async getModel(id) {
    const model = await partsRepository.findModelById(id);
    if (!model) throw new NotFoundError('Product model');
    return model;
  },

  async updateModel(actor, id, patch) {
    const model = await partsRepository.findModelById(id);
    if (!model) throw new NotFoundError('Product model');
    return prisma.$transaction(async (tx) => {
      const updated = await partsRepository.updateModel(id, patch, tx);
      await writeAudit(tx, { ...actor, action: 'model.update', module: 'inventory', entityType: 'ProductModel', entityId: id, afterData: patch });
      return updated;
    });
  },

  async listModels(query) {
    const paging = resolvePaging(query, ['code', 'name', 'createdAt'], 'code');
    const where = {};
    if (query.activeOnly) where.isActive = true;
    if (query.categoryId) where.categoryId = query.categoryId;
    if (query.brandId) where.brandId = query.brandId;
    if (query.search) {
      where.OR = [
        { code: { contains: query.search, mode: 'insensitive' } },
        { name: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    const { rows, total } = await partsRepository.listModels({ where, skip: paging.skip, take: paging.take, orderBy: paging.orderBy });
    return { rows, total, page: paging.page, pageSize: paging.pageSize };
  },

  // --- BOM -------------------------------------------------------------------
  async listBom(modelId) {
    const model = await partsRepository.findModelById(modelId);
    if (!model) throw new NotFoundError('Product model');
    return partsRepository.listBomForModel(modelId);
  },

  async addBom(actor, modelId, { sparePartId, quantity }) {
    const model = await partsRepository.findModelById(modelId);
    if (!model) throw new NotFoundError('Product model');
    const part = await partsRepository.findPartById(sparePartId);
    if (!part) throw new NotFoundError('Spare part');
    if (part.isDiscontinued) throw new RuleViolationError('A discontinued part cannot be added to a BOM — configure an alternate instead');
    const dup = await partsRepository.findBom(modelId, sparePartId);
    if (dup) throw new RuleViolationError('This part is already on the model BOM');
    return prisma.$transaction(async (tx) => {
      const bom = await partsRepository.createBom({ productModelId: modelId, sparePartId, quantity: quantity ?? 1 }, tx);
      await writeAudit(tx, { ...actor, action: 'bom.add', module: 'inventory', entityType: 'Bom', entityId: bom.id, afterData: { productModelId: modelId, sparePartId, quantity: quantity ?? 1 } });
      return bom;
    });
  },

  async removeBom(actor, bomId) {
    const bom = await partsRepository.findBomById(bomId);
    if (!bom) throw new NotFoundError('BOM line');
    return prisma.$transaction(async (tx) => {
      await partsRepository.deleteBom(bomId, tx);
      await writeAudit(tx, { ...actor, action: 'bom.remove', module: 'inventory', entityType: 'Bom', entityId: bomId, beforeData: { productModelId: bom.productModelId, sparePartId: bom.sparePartId } });
      return { id: bomId };
    });
  },

  // --- Alternate parts -------------------------------------------------------
  async listAlternates(partId) {
    const part = await partsRepository.findPartById(partId);
    if (!part) throw new NotFoundError('Spare part');
    return partsRepository.listAlternatesForPart(partId);
  },

  async addAlternate(actor, mainPartId, { alternatePartId, note }) {
    if (mainPartId === alternatePartId) throw new RuleViolationError('A part cannot be its own alternate');
    const [main, alt] = await Promise.all([partsRepository.findPartById(mainPartId), partsRepository.findPartById(alternatePartId)]);
    if (!main) throw new NotFoundError('Main part');
    if (!alt) throw new NotFoundError('Alternate part');
    const dup = await partsRepository.findAlternate(mainPartId, alternatePartId);
    if (dup) throw new RuleViolationError('This alternate is already configured');
    // Prevent a direct circular relationship (B is already an alternate pointing to A).
    const reverse = await partsRepository.findAlternate(alternatePartId, mainPartId);
    if (reverse) throw new RuleViolationError('A reverse alternate already exists — this would create a circular relationship');
    return prisma.$transaction(async (tx) => {
      const rec = await partsRepository.createAlternate({ mainPartId, alternatePartId, note: note ?? null }, tx);
      await writeAudit(tx, { ...actor, action: 'alternate.add', module: 'inventory', entityType: 'AlternatePart', entityId: rec.id, afterData: { mainPartId, alternatePartId } });
      return rec;
    });
  },

  async removeAlternate(actor, altId) {
    const rec = await partsRepository.findAlternateById(altId);
    if (!rec) throw new NotFoundError('Alternate');
    return prisma.$transaction(async (tx) => {
      await partsRepository.deleteAlternate(altId, tx);
      await writeAudit(tx, { ...actor, action: 'alternate.remove', module: 'inventory', entityType: 'AlternatePart', entityId: altId, beforeData: { mainPartId: rec.mainPartId, alternatePartId: rec.alternatePartId } });
      return { id: altId };
    });
  },

  // --- E-catalogue -----------------------------------------------------------
  async listEcatalogue(modelId) {
    const model = await partsRepository.findModelById(modelId);
    if (!model) throw new NotFoundError('Product model');
    return partsRepository.listEcatalogueForModel(modelId);
  },

  async addEcatalogue(actor, modelId, input) {
    const model = await partsRepository.findModelById(modelId);
    if (!model) throw new NotFoundError('Product model');
    return prisma.$transaction(async (tx) => {
      const doc = await partsRepository.createEcatalogue({ productModelId: modelId, title: input.title, attachmentId: input.attachmentId ?? null, version: input.version ?? null }, tx);
      await writeAudit(tx, { ...actor, action: 'ecatalogue.add', module: 'inventory', entityType: 'ECatalogueDocument', entityId: doc.id, afterData: { productModelId: modelId, title: input.title } });
      return doc;
    });
  },

  // --- Catalogue search ------------------------------------------------------
  async catalogue(query) {
    const paging = resolvePaging(query, ['partCode', 'name'], 'partCode');
    const where = {};
    if (query.includeDiscontinued !== true && query.includeDiscontinued !== 'true') where.isDiscontinued = false;
    if (query.search) {
      where.OR = [
        { partCode: { contains: query.search, mode: 'insensitive' } },
        { name: { contains: query.search, mode: 'insensitive' } },
        { sapCode: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    const { rows, total } = await partsRepository.searchParts({ where, skip: paging.skip, take: paging.take, orderBy: paging.orderBy });
    const stock = await partsRepository.stockTotals(rows.map((r) => r.id));
    const mapped = rows.map((p) => ({
      id: p.id,
      partCode: p.partCode,
      name: p.name,
      uom: p.uom,
      partCategory: p.partCategory,
      isActive: p.isActive,
      isDiscontinued: p.isDiscontinued,
      stockOnHand: stock[p.id] ?? 0,
      models: p.boms.map((b) => ({ code: b.productModel.code, name: b.productModel.name, quantity: b.quantity })),
      alternates: p.alternateAsMain.map((a) => ({ partCode: a.alternatePart.partCode, name: a.alternatePart.name, isDiscontinued: a.alternatePart.isDiscontinued })),
    }));
    return { rows: mapped, total, page: paging.page, pageSize: paging.pageSize };
  },
};

export default partsService;
