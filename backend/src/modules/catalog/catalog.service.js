/**
 * Catalogue read model — the simple price list a technician shows the customer.
 * Merges sellable finished products (ProductModel) and spare parts (SparePart),
 * each priced with the SAME server-side engine used for quotations/sales, so the
 * displayed "original -> discount -> your price" is exactly what the bill charges.
 * Pricing is admin-set on the master (listPrice/salePrice + standing offer
 * discount); nothing here is hardcoded and the client never sends a price.
 */
import { prisma } from '../../database/prismaClient.js';
import { salesRepository as salesRepo } from '../sales/sales.repository.js';
import { computeLine, resolveListPrice } from '../sales/sales.pricing.js';

const MAX = 80;

function priceItem(item, taxConfig) {
  if (resolveListPrice(item) == null) return null; // no price configured → not shown
  try {
    const l = computeLine({
      item,
      taxConfig,
      input: {
        quantity: 1,
        discountType: item.offerDiscountType ?? 'NONE',
        discountValue: item.offerDiscountValue != null ? Number(item.offerDiscountValue) : 0,
        interState: false,
      },
      allowOverride: true, // the admin-configured standing offer is authoritative
    });
    return {
      originalPrice: Number(l.unitListPrice),
      discountType: l.discountType,
      discountValue: Number(l.discountValue),
      unitDiscount: Number(l.unitDiscount),
      sellingPrice: Number(l.unitOfferPrice),
      taxRatePct: Number(l.taxRatePct),
      gstInclusive: Boolean(l.gstInclusive),
    };
  } catch {
    return null; // skip anything the pricing engine can't price cleanly
  }
}

async function taxMapFor(ids, client = prisma) {
  const unique = [...new Set(ids.filter(Boolean))];
  const entries = await Promise.all(unique.map(async (id) => [id, await salesRepo.findTaxConfigById(id, client)]));
  return Object.fromEntries(entries);
}

export const catalogService = {
  /** Flat, priced catalogue of products + spare parts. `kind` optionally filters. */
  async list(_user, { search, kind } = {}) {
    const q = (search ?? '').trim();
    const nameOr = q
      ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { code: { contains: q, mode: 'insensitive' } }] }
      : {};
    const partOr = q
      ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { partCode: { contains: q, mode: 'insensitive' } }] }
      : {};

    const [products, parts] = await Promise.all([
      kind === 'SPARE_PART'
        ? []
        : prisma.productModel.findMany({
            where: { isActive: true, isDiscontinued: false, sellable: true, ...nameOr },
            take: MAX,
            orderBy: { name: 'asc' },
          }),
      kind === 'PRODUCT'
        ? []
        : prisma.sparePart.findMany({
            where: { isActive: true, isDiscontinued: false, salePrice: { not: null }, ...partOr },
            take: MAX,
            orderBy: { name: 'asc' },
          }),
    ]);

    const taxMap = await taxMapFor([...products.map((p) => p.gstTaxConfigId), ...parts.map((p) => p.gstTaxConfigId)]);

    const items = [];
    for (const p of products) {
      const price = priceItem(p, p.gstTaxConfigId ? taxMap[p.gstTaxConfigId] : null);
      if (price) items.push({ kind: 'PRODUCT', id: p.id, name: p.name, code: p.code, imageUrl: null, ...price });
    }
    for (const sp of parts) {
      const price = priceItem(sp, sp.gstTaxConfigId ? taxMap[sp.gstTaxConfigId] : null);
      if (price) items.push({ kind: 'SPARE_PART', id: sp.id, name: sp.name, code: sp.partCode, imageUrl: null, ...price });
    }
    // Products first, then parts, each already name-sorted.
    return { items, mapNote: null };
  },
};

export default catalogService;
