/**
 * Product master service (finished, sellable products). Global reference data,
 * permission-gated (product:read / product:write), every mutation audited.
 * Prices/limits are operator-entered — nothing hardcoded. Products are marked
 * discontinued (flag + timestamp), never deleted, so historical quotations and
 * sales keep their references.
 */
import { prisma } from '../../database/prismaClient.js';
import { productRepository as repo } from './product.repository.js';
import { writeAudit } from '../../lib/audit.js';
import { resolvePaging } from '../../lib/pagination.js';
import { toMoney, Decimal } from '../../lib/money.js';
import { NotFoundError, RuleViolationError, ConflictError } from '../../lib/errors.js';

function validatePricing(input) {
  if (input.mrp != null && new Decimal(input.mrp).lt(0)) throw new RuleViolationError('MRP cannot be negative');
  if (input.listPrice != null && new Decimal(input.listPrice).lt(0)) throw new RuleViolationError('List price cannot be negative');
  if (input.minSellingPrice != null && input.listPrice != null && new Decimal(input.minSellingPrice).gt(new Decimal(input.listPrice))) {
    throw new RuleViolationError('Minimum selling price cannot exceed the list price');
  }
  if (input.maxDiscountPct != null) {
    const p = new Decimal(input.maxDiscountPct);
    if (p.lt(0) || p.gt(100)) throw new RuleViolationError('Max discount % must be between 0 and 100');
  }
  if (input.gstRatePct != null) {
    const g = new Decimal(input.gstRatePct);
    if (g.lt(0) || g.gt(100)) throw new RuleViolationError('GST % must be between 0 and 100');
  }
  validateOffer(input);
}

/** Validate the standing "ongoing discount" (shared by product + parts). */
export function validateOffer(input) {
  const type = input.offerDiscountType ?? 'NONE';
  const value = input.offerDiscountValue != null ? new Decimal(input.offerDiscountValue) : new Decimal(0);
  if (value.lt(0)) throw new RuleViolationError('Discount cannot be negative');
  if (type === 'PERCENT' && value.gt(100)) throw new RuleViolationError('Discount percent cannot exceed 100');
  if (type === 'NONE' && value.gt(0)) throw new RuleViolationError('Set a discount type (fixed or percent) for a non-zero discount');
  const original = input.listPrice ?? input.mrp ?? input.salePrice ?? null;
  if (type === 'FIXED' && original != null && value.gt(new Decimal(original))) {
    throw new RuleViolationError('Fixed discount cannot exceed the original price');
  }
}

export const productService = {
  async list(query) {
    const paging = resolvePaging(query, ['code', 'name', 'mrp', 'createdAt'], 'name');
    const where = {};
    if (query.sellableOnly === undefined || query.sellableOnly === true || query.sellableOnly === 'true') where.sellable = true;
    if (query.includeDiscontinued !== true && query.includeDiscontinued !== 'true') where.isDiscontinued = false;
    if (query.categoryId) where.categoryId = query.categoryId;
    if (query.brandId) where.brandId = query.brandId;
    if (query.search) {
      where.OR = [
        { code: { contains: query.search, mode: 'insensitive' } },
        { name: { contains: query.search, mode: 'insensitive' } },
        { materialCode: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    const { rows, total } = await repo.list({ where, skip: paging.skip, take: paging.take, orderBy: paging.orderBy });
    return { rows, total, page: paging.page, pageSize: paging.pageSize };
  },

  async get(id) {
    const product = await repo.findById(id);
    if (!product) throw new NotFoundError('Product');
    return product;
  },

  async create(actor, input) {
    validatePricing(input);
    const existing = await repo.findByCode(input.code);
    if (existing) throw new ConflictError('A product with this code already exists');
    return prisma.$transaction(async (tx) => {
      const created = await repo.create(
        {
          code: input.code,
          materialCode: input.materialCode ?? null,
          name: input.name,
          description: input.description ?? null,
          categoryId: input.categoryId ?? null,
          divisionId: input.divisionId ?? null,
          brandId: input.brandId ?? null,
          companyCodeId: input.companyCodeId ?? null,
          sellable: input.sellable ?? true,
          mrp: input.mrp != null ? toMoney(input.mrp) : null,
          listPrice: input.listPrice != null ? toMoney(input.listPrice) : null,
          minSellingPrice: input.minSellingPrice != null ? toMoney(input.minSellingPrice) : null,
          maxDiscountPct: input.maxDiscountPct ?? null,
          offerDiscountType: input.offerDiscountType ?? 'NONE',
          offerDiscountValue: input.offerDiscountValue != null ? toMoney(input.offerDiscountValue) : 0,
          gstRatePct: input.gstRatePct != null ? input.gstRatePct : null,
          priceGstInclusive: input.priceGstInclusive ?? false,
          gstTaxConfigId: input.gstTaxConfigId ?? null,
          isActive: input.isActive ?? true,
        },
        tx,
      );
      await writeAudit(tx, { ...actor, action: 'product.create', module: 'product', entityType: 'ProductModel', entityId: created.id, afterData: { code: created.code, name: created.name } });
      return repo.findById(created.id, tx);
    });
  },

  async update(actor, id, patch) {
    const product = await repo.findById(id);
    if (!product) throw new NotFoundError('Product');
    validatePricing({ ...product, ...patch });
    const data = { ...patch };
    for (const k of ['mrp', 'listPrice', 'minSellingPrice', 'offerDiscountValue']) if (data[k] != null) data[k] = toMoney(data[k]);
    return prisma.$transaction(async (tx) => {
      const updated = await repo.update(id, data, tx);
      await writeAudit(tx, { ...actor, action: 'product.update', module: 'product', entityType: 'ProductModel', entityId: id, afterData: { ...patch } });
      return repo.findById(updated.id, tx);
    });
  },

  async discontinue(actor, id) {
    const product = await repo.findById(id);
    if (!product) throw new NotFoundError('Product');
    if (product.isDiscontinued) throw new RuleViolationError('Product is already discontinued');
    return prisma.$transaction(async (tx) => {
      const updated = await repo.update(id, { isDiscontinued: true, sellable: false }, tx);
      await writeAudit(tx, { ...actor, action: 'product.discontinue', module: 'product', entityType: 'ProductModel', entityId: id });
      return updated;
    });
  },

  async restore(actor, id) {
    const product = await repo.findById(id);
    if (!product) throw new NotFoundError('Product');
    if (!product.isDiscontinued) throw new RuleViolationError('Product is not discontinued');
    return prisma.$transaction(async (tx) => {
      const updated = await repo.update(id, { isDiscontinued: false, sellable: true }, tx);
      await writeAudit(tx, { ...actor, action: 'product.restore', module: 'product', entityType: 'ProductModel', entityId: id });
      return updated;
    });
  },

  // --- Compatible parts (BOM) ------------------------------------------------
  async addCompatiblePart(actor, productId, { sparePartId, quantity }) {
    const product = await repo.findById(productId);
    if (!product) throw new NotFoundError('Product');
    const part = await repo.findPartById(sparePartId);
    if (!part) throw new NotFoundError('Spare part');
    if (part.isDiscontinued) throw new RuleViolationError('A discontinued part cannot be added — configure an alternate instead');
    const dup = await repo.findBom(productId, sparePartId);
    if (dup) throw new RuleViolationError('This part is already linked to the product');
    return prisma.$transaction(async (tx) => {
      const bom = await repo.createBom({ productModelId: productId, sparePartId, quantity: quantity ?? 1 }, tx);
      await writeAudit(tx, { ...actor, action: 'product.part.link', module: 'product', entityType: 'Bom', entityId: bom.id, afterData: { productModelId: productId, sparePartId } });
      return bom;
    });
  },

  async removeCompatiblePart(actor, productId, bomId) {
    const bom = await repo.findBomById(bomId);
    if (!bom || bom.productModelId !== productId) throw new NotFoundError('Linked part');
    return prisma.$transaction(async (tx) => {
      await repo.deleteBom(bomId, tx);
      await writeAudit(tx, { ...actor, action: 'product.part.unlink', module: 'product', entityType: 'Bom', entityId: bomId, beforeData: { productModelId: productId, sparePartId: bom.sparePartId } });
      return { id: bomId };
    });
  },
};

export default productService;
