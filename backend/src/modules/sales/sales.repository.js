/** Quotations, sales, sale payments and handovers; plus the lookups they need. */
import { prisma } from '../../database/prismaClient.js';

const QUOTE_INCLUDE = { lines: { orderBy: { itemName: 'asc' } } };
const SALE_INCLUDE = {
  lines: { orderBy: { itemName: 'asc' } },
  payments: { orderBy: { receivedAt: 'asc' } },
  handovers: { orderBy: { handedOverAt: 'asc' } },
};

export const salesRepository = {
  // --- Item + config lookups -------------------------------------------------
  findProductModel(id, client = prisma) {
    return client.productModel.findUnique({
      where: { id },
      select: { id: true, code: true, name: true, listPrice: true, mrp: true, minSellingPrice: true, maxDiscountPct: true, offerDiscountType: true, offerDiscountValue: true, gstRatePct: true, priceGstInclusive: true, gstTaxConfigId: true, categoryId: true, sellable: true, isDiscontinued: true },
    });
  },
  findSparePart(id, client = prisma) {
    return client.sparePart.findUnique({
      where: { id },
      select: { id: true, partCode: true, name: true, salePrice: true, minSellingPrice: true, maxDiscountPct: true, offerDiscountType: true, offerDiscountValue: true, gstRatePct: true, priceGstInclusive: true, gstTaxConfigId: true, hsnCode: true, isActive: true, isDiscontinued: true },
    });
  },
  findTaxConfigById(id, client = prisma) {
    return client.gstTaxConfig.findUnique({ where: { id } });
  },
  findActiveTaxConfigByHsn(hsnCode, now = new Date(), client = prisma) {
    if (!hsnCode) return null;
    return client.gstTaxConfig.findFirst({
      where: { hsnCode, isActive: true, effectiveFrom: { lte: now }, OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }] },
      orderBy: { effectiveFrom: 'desc' },
    });
  },
  technicianByUserId(userId, client = prisma) {
    return client.technician.findUnique({ where: { userId }, select: { id: true, branchId: true } });
  },
  technicianById(id, client = prisma) {
    return client.technician.findUnique({ where: { id }, select: { id: true, branchId: true, code: true } });
  },
  technicianStockLocation(technicianId, client = prisma) {
    return client.inventoryLocation.findFirst({ where: { technicianId }, select: { id: true } });
  },
  customerById(id, client = prisma) {
    return client.customer.findUnique({ where: { id }, select: { id: true, fullName: true, primaryPhone: true, customerCode: true } });
  },
  complaintBillingInfo(id, client = prisma) {
    return client.complaint.findUnique({ where: { id }, select: { complaintNo: true, serviceCharge: true, serviceChargeGstPct: true, serviceChargeGstInclusive: true } });
  },
  defaultBillingEntity(client = prisma) {
    return client.billingEntity.findFirst({ where: { isDefault: true, isActive: true }, orderBy: { createdAt: 'asc' } });
  },
  attachmentById(attachmentId, client = prisma) {
    return client.attachment.findUnique({ where: { id: attachmentId }, select: { id: true, entityType: true, entityId: true, category: true } });
  },
  quotationScopeInfo(id, client = prisma) {
    return client.quotation.findUnique({ where: { id }, select: { id: true, technicianId: true, branchId: true } });
  },
  saleScopeInfo(id, client = prisma) {
    return client.sale.findUnique({ where: { id }, select: { id: true, technicianId: true, branchId: true } });
  },

  // --- Quotations ------------------------------------------------------------
  async createQuotation(data, lines, client = prisma) {
    return client.quotation.create({ data: { ...data, lines: { create: lines } }, include: QUOTE_INCLUDE });
  },
  findQuotationById(id, client = prisma) {
    return client.quotation.findUnique({ where: { id }, include: QUOTE_INCLUDE });
  },
  updateQuotation(id, data, client = prisma) {
    return client.quotation.update({ where: { id }, data, include: QUOTE_INCLUDE });
  },
  async replaceQuotationLines(id, lines, client = prisma) {
    await client.quotationLine.deleteMany({ where: { quotationId: id } });
    await client.quotationLine.createMany({ data: lines.map((l) => ({ ...l, quotationId: id })) });
  },
  async listQuotations({ where, skip, take, orderBy }, client = prisma) {
    const [rows, total] = await Promise.all([
      client.quotation.findMany({ where, skip, take, orderBy, include: { lines: { select: { id: true } } } }),
      client.quotation.count({ where }),
    ]);
    return { rows, total };
  },

  // --- Sales -----------------------------------------------------------------
  async createSale(data, lines, client = prisma) {
    return client.sale.create({ data: { ...data, lines: { create: lines } }, include: SALE_INCLUDE });
  },
  findSaleById(id, client = prisma) {
    return client.sale.findUnique({ where: { id }, include: SALE_INCLUDE });
  },
  findSaleByQuotationId(quotationId, client = prisma) {
    return client.sale.findUnique({ where: { quotationId }, select: { id: true } });
  },
  updateSale(id, data, client = prisma) {
    return client.sale.update({ where: { id }, data, include: SALE_INCLUDE });
  },
  async listSales({ where, skip, take, orderBy }, client = prisma) {
    const [rows, total] = await Promise.all([
      client.sale.findMany({ where, skip, take, orderBy, include: { lines: { select: { id: true } }, payments: { select: { amount: true } } } }),
      client.sale.count({ where }),
    ]);
    return { rows, total };
  },
  saleLineById(id, client = prisma) {
    return client.saleLine.findUnique({ where: { id } });
  },
  async productCategoryMap(productModelIds, client = prisma) {
    const ids = [...new Set(productModelIds.filter(Boolean))];
    if (!ids.length) return {};
    const rows = await client.productModel.findMany({ where: { id: { in: ids } }, select: { id: true, categoryId: true } });
    const map = {};
    for (const r of rows) map[r.id] = r.categoryId ?? null;
    return map;
  },
  updateSaleLine(id, data, client = prisma) {
    return client.saleLine.update({ where: { id }, data });
  },

  // --- Payments & handovers --------------------------------------------------
  findPaymentByReference(saleId, reference, client = prisma) {
    return client.salePayment.findFirst({ where: { saleId, reference } });
  },
  createPayment(data, client = prisma) {
    return client.salePayment.create({ data });
  },
  sumPayments(saleId, client = prisma) {
    return client.salePayment.aggregate({ where: { saleId }, _sum: { amount: true } });
  },
  createHandover(data, client = prisma) {
    return client.handover.create({ data });
  },
  handedOverQtyForLine(saleLineId, client = prisma) {
    return client.handover.aggregate({ where: { saleLineId }, _sum: { quantity: true } });
  },
};

export default salesRepository;
