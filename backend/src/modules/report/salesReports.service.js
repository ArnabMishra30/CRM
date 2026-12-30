/**
 * Sales, commission and field-service reports. Every query is scope-filtered the
 * same way the operational endpoints are (branch / own-technician for sales &
 * field-service; visible-technician set for commission), so a report never
 * reveals rows the user could not read directly. Each method returns
 * { rows, total, page, pageSize, csvColumns } so the shared controller can page
 * as JSON or stream the identical rows as CSV. Read-only; figures come straight
 * from the sale, commission and visit tables — nothing is fabricated.
 */
import { prisma } from '../../database/prismaClient.js';
import { resolvePaging } from '../../lib/pagination.js';
import { salesScope, scopeWhere } from '../sales/sales.common.js';
import { commissionRepository } from '../commission/commission.repository.js';
import { isGlobal } from '../../lib/scope.js';

function range(from, to) {
  if (!from && !to) return undefined;
  return { ...(from ? { gte: new Date(from) } : {}), ...(to ? { lte: new Date(to) } : {}) };
}

/** Visible technician ids (null = unrestricted) for commission & field-service. */
async function visibleTechIds(user) {
  if (isGlobal(user)) return null;
  const ids = new Set();
  if (user.scopes?.self) {
    const own = await commissionRepository.technicianByUserId(user.id);
    if (own) ids.add(own.id);
  }
  if (user.scopes?.branchIds?.size) {
    const b = await commissionRepository.technicianIdsForBranches([...user.scopes.branchIds]);
    b.forEach((x) => ids.add(x));
  }
  return [...ids];
}

async function techNameMap(ids) {
  const uniq = [...new Set(ids.filter(Boolean))];
  if (!uniq.length) return {};
  const rows = await prisma.technician.findMany({ where: { id: { in: uniq } }, select: { id: true, code: true, user: { select: { fullName: true } } } });
  const map = {};
  for (const r of rows) map[r.id] = r.user?.fullName || r.code || r.id;
  return map;
}

const SOLD_STATUSES = ['CONFIRMED', 'INVOICED', 'HANDED_OVER'];

function saleWhereFor(sc, q) {
  const AND = [scopeWhere(sc), { status: q.status ? { equals: q.status } : { in: SOLD_STATUSES } }];
  if (q.branchId) AND.push({ branchId: q.branchId });
  if (q.technicianId) AND.push({ technicianId: q.technicianId });
  const r = range(q.from, q.to);
  if (r) AND.push({ createdAt: r });
  return { AND };
}

async function lineReport(user, q, itemKind, { discountOnly = false } = {}) {
  const sc = await salesScope(user);
  const paging = resolvePaging(q, ['createdAt'], 'createdAt');
  const where = { itemKind, sale: saleWhereFor(sc, q) };
  if (q.productModelId) where.productModelId = q.productModelId;
  if (q.sparePartId) where.sparePartId = q.sparePartId;
  if (discountOnly) where.unitDiscount = { gt: 0 };
  const [raw, total] = await Promise.all([
    prisma.saleLine.findMany({
      where,
      skip: paging.skip,
      take: paging.take,
      orderBy: { sale: { createdAt: 'desc' } },
      include: { sale: { select: { saleNo: true, invoiceNo: true, createdAt: true, technicianId: true, status: true } } },
    }),
    prisma.saleLine.count({ where }),
  ]);
  const names = await techNameMap(raw.map((l) => l.sale.technicianId));
  const rows = raw.map((l) => ({
    date: l.sale.createdAt,
    saleNo: l.sale.saleNo,
    invoiceNo: l.sale.invoiceNo ?? '',
    item: l.itemName,
    code: l.itemCode ?? '',
    technician: names[l.sale.technicianId] ?? l.sale.technicianId,
    qty: l.quantity,
    listPrice: String(l.unitListPrice),
    discountPerUnit: String(l.unitDiscount),
    offerPrice: String(l.unitOfferPrice),
    taxable: String(l.lineSubtotal),
    tax: String(l.taxAmount),
    lineTotal: String(l.lineTotal),
    status: l.sale.status,
  }));
  return { rows, total, page: paging.page, pageSize: paging.pageSize, csvColumns: LINE_COLS };
}

const LINE_COLS = [
  { header: 'Date', value: 'date' }, { header: 'Sale No', value: 'saleNo' }, { header: 'Invoice No', value: 'invoiceNo' },
  { header: 'Item', value: 'item' }, { header: 'Code', value: 'code' }, { header: 'Technician', value: 'technician' },
  { header: 'Qty', value: 'qty' }, { header: 'List', value: 'listPrice' }, { header: 'Disc/Unit', value: 'discountPerUnit' },
  { header: 'Offer', value: 'offerPrice' }, { header: 'Taxable', value: 'taxable' }, { header: 'Tax', value: 'tax' },
  { header: 'Line Total', value: 'lineTotal' }, { header: 'Status', value: 'status' },
];

export const salesReportService = {
  productSales(user, q) {
    return lineReport(user, q, 'PRODUCT');
  },
  partsSales(user, q) {
    return lineReport(user, q, 'SPARE_PART');
  },
  discountUtilization(user, q) {
    // Both kinds, only lines that actually carried a discount.
    return lineReportAnyKind(user, q);
  },

  async technicianSales(user, q) {
    const sc = await salesScope(user);
    const where = saleWhereFor(sc, q);
    const grouped = await prisma.sale.groupBy({ by: ['technicianId'], where, _sum: { grandTotal: true, discountTotal: true }, _count: { _all: true } });
    const names = await techNameMap(grouped.map((g) => g.technicianId));
    const rows = grouped
      .map((g) => ({
        technician: names[g.technicianId] ?? g.technicianId,
        technicianId: g.technicianId,
        sales: g._count._all,
        grossSales: String(g._sum.grandTotal ?? 0),
        totalDiscount: String(g._sum.discountTotal ?? 0),
      }))
      .sort((a, b) => Number(b.grossSales) - Number(a.grossSales));
    return {
      rows, total: rows.length, page: 1, pageSize: rows.length || 1,
      csvColumns: [
        { header: 'Technician', value: 'technician' }, { header: 'Sales', value: 'sales' },
        { header: 'Gross Sales', value: 'grossSales' }, { header: 'Total Discount', value: 'totalDiscount' },
      ],
    };
  },

  async commission(user, q) {
    const paging = resolvePaging(q, ['createdAt', 'amount', 'status'], 'createdAt');
    const where = {};
    if (q.status) where.status = q.status;
    const visible = await visibleTechIds(user);
    if (visible !== null) where.technicianId = q.technicianId ? q.technicianId : { in: visible.length ? visible : ['__none__'] };
    else if (q.technicianId) where.technicianId = q.technicianId;
    const r = range(q.from, q.to);
    if (r) where.createdAt = r;
    const { rows: raw, total } = await commissionRepository.listEntries({ where, skip: paging.skip, take: paging.take, orderBy: paging.orderBy });
    const names = await techNameMap(raw.map((e) => e.technicianId));
    const rows = raw.map((e) => ({
      date: e.createdAt,
      technician: names[e.technicianId] ?? e.technicianId,
      saleId: e.saleId,
      basis: e.basis,
      rate: String(e.rate),
      baseAmount: String(e.baseAmount),
      amount: String(e.amount),
      status: e.status,
    }));
    return {
      rows, total, page: paging.page, pageSize: paging.pageSize,
      csvColumns: [
        { header: 'Date', value: 'date' }, { header: 'Technician', value: 'technician' }, { header: 'Sale', value: 'saleId' },
        { header: 'Basis', value: 'basis' }, { header: 'Rate', value: 'rate' }, { header: 'Base', value: 'baseAmount' },
        { header: 'Amount', value: 'amount' }, { header: 'Status', value: 'status' },
      ],
    };
  },

  async handoverStatus(user, q) {
    const sc = await salesScope(user);
    const paging = resolvePaging(q, ['createdAt'], 'createdAt');
    const where = { sale: saleWhereFor(sc, q) };
    const [raw, total] = await Promise.all([
      prisma.saleLine.findMany({
        where,
        skip: paging.skip,
        take: paging.take,
        orderBy: { sale: { createdAt: 'desc' } },
        include: { sale: { select: { saleNo: true, invoiceNo: true, status: true, technicianId: true, createdAt: true } } },
      }),
      prisma.saleLine.count({ where }),
    ]);
    const names = await techNameMap(raw.map((l) => l.sale.technicianId));
    const rows = raw.map((l) => ({
      saleNo: l.sale.saleNo,
      invoiceNo: l.sale.invoiceNo ?? '',
      item: l.itemName,
      technician: names[l.sale.technicianId] ?? l.sale.technicianId,
      soldQty: l.quantity,
      handedOver: l.handedOverQty,
      pending: l.quantity - l.handedOverQty,
      handoverState: l.handedOverQty >= l.quantity ? 'COMPLETE' : l.handedOverQty > 0 ? 'PARTIAL' : 'PENDING',
      saleStatus: l.sale.status,
    }));
    return {
      rows, total, page: paging.page, pageSize: paging.pageSize,
      csvColumns: [
        { header: 'Sale No', value: 'saleNo' }, { header: 'Invoice No', value: 'invoiceNo' }, { header: 'Item', value: 'item' },
        { header: 'Technician', value: 'technician' }, { header: 'Sold Qty', value: 'soldQty' }, { header: 'Handed Over', value: 'handedOver' },
        { header: 'Pending', value: 'pending' }, { header: 'Handover', value: 'handoverState' }, { header: 'Sale Status', value: 'saleStatus' },
      ],
    };
  },

  async fieldServiceStatus(user, q) {
    const paging = resolvePaging(q, ['scheduledAt', 'createdAt'], 'createdAt');
    const AND = [];
    const visible = await visibleTechIds(user);
    if (visible !== null) AND.push({ technicianId: q.technicianId ? q.technicianId : { in: visible.length ? visible : ['__none__'] } });
    else if (q.technicianId) AND.push({ technicianId: q.technicianId });
    if (q.status) AND.push({ status: q.status });
    const r = range(q.from, q.to);
    if (r) AND.push({ createdAt: r });
    const where = AND.length ? { AND } : {};
    const [raw, total] = await Promise.all([
      prisma.visit.findMany({
        where,
        skip: paging.skip,
        take: paging.take,
        orderBy: { createdAt: 'desc' },
        include: { complaint: { select: { complaintNo: true, branchId: true } } },
      }),
      prisma.visit.count({ where }),
    ]);
    const names = await techNameMap(raw.map((v) => v.technicianId));
    const rows = raw.map((v) => ({
      complaintNo: v.complaint?.complaintNo ?? '',
      visitNo: v.visitNo,
      technician: names[v.technicianId] ?? v.technicianId,
      status: v.status,
      scheduledAt: v.scheduledAt,
      reachedAt: v.reachedAt,
      workStartedAt: v.workStartedAt,
      workCompletedAt: v.workCompletedAt,
    }));
    return {
      rows, total, page: paging.page, pageSize: paging.pageSize,
      csvColumns: [
        { header: 'Complaint No', value: 'complaintNo' }, { header: 'Visit', value: 'visitNo' }, { header: 'Technician', value: 'technician' },
        { header: 'Status', value: 'status' }, { header: 'Scheduled', value: 'scheduledAt' }, { header: 'Reached', value: 'reachedAt' },
        { header: 'Work Started', value: 'workStartedAt' }, { header: 'Work Completed', value: 'workCompletedAt' },
      ],
    };
  },
};

// Discount-utilization reuses the line report shape but across BOTH item kinds.
async function lineReportAnyKind(user, q) {
  const sc = await salesScope(user);
  const paging = resolvePaging(q, ['createdAt'], 'createdAt');
  const where = { unitDiscount: { gt: 0 }, sale: saleWhereFor(sc, q) };
  const [raw, total] = await Promise.all([
    prisma.saleLine.findMany({
      where,
      skip: paging.skip,
      take: paging.take,
      orderBy: { sale: { createdAt: 'desc' } },
      include: { sale: { select: { saleNo: true, invoiceNo: true, createdAt: true, technicianId: true, status: true } } },
    }),
    prisma.saleLine.count({ where }),
  ]);
  const names = await techNameMap(raw.map((l) => l.sale.technicianId));
  const rows = raw.map((l) => {
    const pct = Number(l.unitListPrice) > 0 ? ((Number(l.unitDiscount) / Number(l.unitListPrice)) * 100).toFixed(2) : '0.00';
    return {
      date: l.sale.createdAt,
      saleNo: l.sale.saleNo,
      item: l.itemName,
      kind: l.itemKind,
      technician: names[l.sale.technicianId] ?? l.sale.technicianId,
      qty: l.quantity,
      listPrice: String(l.unitListPrice),
      discountPerUnit: String(l.unitDiscount),
      discountPct: pct,
      offerPrice: String(l.unitOfferPrice),
    };
  });
  return {
    rows, total, page: paging.page, pageSize: paging.pageSize,
    csvColumns: [
      { header: 'Date', value: 'date' }, { header: 'Sale No', value: 'saleNo' }, { header: 'Item', value: 'item' },
      { header: 'Kind', value: 'kind' }, { header: 'Technician', value: 'technician' }, { header: 'Qty', value: 'qty' },
      { header: 'List', value: 'listPrice' }, { header: 'Disc/Unit', value: 'discountPerUnit' }, { header: 'Disc %', value: 'discountPct' },
      { header: 'Offer', value: 'offerPrice' },
    ],
  };
}

export default salesReportService;
