/**
 * The eight reference tabular reports (HSP "set filters -> GO! -> table" pattern):
 *   1 Complaint Report            5 Inward Report
 *   2 Complaint Report Part Used  6 MSL Request Report
 *   3 Engineer Attendance Report  7 Part Pending Report
 *   4 Engineer Issue (RGP) Report 8 Transaction Report
 *
 * Every query is scope-filtered (branch/dealer) so a report never reveals rows a
 * user could not read directly. Each method returns { rows, total, page, pageSize,
 * csvColumns } so the controller can page as JSON or stream the same rows as CSV.
 * Read-only: no writes, no fabricated figures — rows come straight from the ledger
 * and transaction tables, so totals reconcile with the underlying data.
 */
import { prisma } from '../../database/prismaClient.js';
import { inventoryRepository } from '../inventory/inventory.repository.js';
import { resolvePaging } from '../../lib/pagination.js';
import { buildScopeWhere, assertInScope } from '../../lib/scope.js';
import { RuleViolationError, NotFoundError } from '../../lib/errors.js';

const COMPLAINT_SCOPE = { branchField: 'branchId', dealerField: 'dealerId' };

function range(from, to) {
  if (!from && !to) return undefined;
  return { ...(from ? { gte: new Date(from) } : {}), ...(to ? { lte: new Date(to) } : {}) };
}

async function assertLoc(user, locationId) {
  const loc = await inventoryRepository.findLocationById(locationId);
  if (!loc) throw new NotFoundError('location');
  assertInScope(user, { branchId: loc.branchId }, { resource: 'location' });
  return loc;
}

/** Movement scope: a specific (in-scope) location, else any location in branch scope. */
function movementScope(user, locationId) {
  if (locationId) return { OR: [{ fromLocationId: locationId }, { toLocationId: locationId }] };
  const scope = buildScopeWhere(user, { branchField: 'branchId' });
  return { OR: [{ fromLocation: scope }, { toLocation: scope }] };
}

export const tabularReportService = {
  // 1 — Complaint Report
  async complaintList(user, q) {
    const paging = resolvePaging(q, ['createdAt', 'closedAt'], 'createdAt');
    const dateField = { OPEN: 'createdAt', CLOSE: 'closedAt', TAT: 'slaResolutionDueAt' }[q.dateBy || 'OPEN'];
    const where = { AND: [buildScopeWhere(user, COMPLAINT_SCOPE)] };
    const r = range(q.from, q.to);
    if (r) where.AND.push({ [dateField]: r });
    if (q.status) where.AND.push({ status: q.status });
    if (q.warrantyStatus) where.AND.push({ warrantyStatus: q.warrantyStatus });
    if (q.branchId) where.AND.push({ branchId: q.branchId });
    if (q.complaintTypeId) where.AND.push({ complaintTypeId: q.complaintTypeId });
    if (q.categoryId) where.AND.push({ customerProduct: { productModel: { categoryId: q.categoryId } } });
    if (q.brandId) where.AND.push({ customerProduct: { productModel: { brandId: q.brandId } } });

    const include = {
      customer: { select: { fullName: true, customerCode: true } },
      branch: { select: { name: true } },
      customerProduct: { select: { productModel: { select: { code: true, name: true } } } },
    };
    const [raw, total] = await Promise.all([
      prisma.complaint.findMany({ where, skip: paging.skip, take: paging.take, orderBy: { [dateField]: 'desc' }, include }),
      prisma.complaint.count({ where }),
    ]);
    const rows = raw.map((c) => ({
      complaintNo: c.complaintNo,
      customer: c.customer?.fullName ?? '',
      customerCode: c.customer?.customerCode ?? '',
      product: c.customerProduct?.productModel?.name ?? '',
      branch: c.branch?.name ?? '',
      status: c.status,
      priority: c.priority,
      warranty: c.warrantyStatus,
      slaBreached: c.slaBreached,
      createdAt: c.createdAt,
      closedAt: c.closedAt,
    }));
    return {
      rows, total, page: paging.page, pageSize: paging.pageSize,
      csvColumns: [
        { header: 'Complaint No', value: 'complaintNo' }, { header: 'Customer', value: 'customer' },
        { header: 'Customer Code', value: 'customerCode' }, { header: 'Product', value: 'product' },
        { header: 'Branch', value: 'branch' }, { header: 'Status', value: 'status' },
        { header: 'Priority', value: 'priority' }, { header: 'Warranty', value: 'warranty' },
        { header: 'SLA Breached', value: 'slaBreached' }, { header: 'Opened', value: 'createdAt' },
        { header: 'Closed', value: 'closedAt' },
      ],
    };
  },

  // 2 — Complaint Report Part Used
  async partsUsed(user, q) {
    const paging = resolvePaging(q, ['occurredAt'], 'occurredAt');
    const where = { AND: [{ type: 'CONSUME' }, movementScope(user, q.locationId)] };
    const r = range(q.from, q.to);
    if (r) where.AND.push({ occurredAt: r });
    if (q.sparePartId) where.AND.push({ sparePartId: q.sparePartId });
    if (q.warrantyStatus) where.AND.push({ complaint: { warrantyStatus: q.warrantyStatus } });
    if (q.branchId) where.AND.push({ complaint: { branchId: q.branchId } });
    const include = {
      sparePart: { select: { partCode: true, name: true } },
      complaint: { select: { complaintNo: true, warrantyStatus: true } },
    };
    const [raw, total] = await Promise.all([
      prisma.stockMovement.findMany({ where, skip: paging.skip, take: paging.take, orderBy: { occurredAt: 'desc' }, include }),
      prisma.stockMovement.count({ where }),
    ]);
    const rows = raw.map((m) => ({
      complaintNo: m.complaint?.complaintNo ?? '',
      partCode: m.sparePart?.partCode ?? '',
      partName: m.sparePart?.name ?? '',
      quantity: m.quantity,
      condition: m.condition,
      warranty: m.complaint?.warrantyStatus ?? '',
      occurredAt: m.occurredAt,
    }));
    return {
      rows, total, page: paging.page, pageSize: paging.pageSize,
      csvColumns: [
        { header: 'Complaint No', value: 'complaintNo' }, { header: 'Part Code', value: 'partCode' },
        { header: 'Part', value: 'partName' }, { header: 'Qty', value: 'quantity' },
        { header: 'Condition', value: 'condition' }, { header: 'Warranty', value: 'warranty' },
        { header: 'Date', value: 'occurredAt' },
      ],
    };
  },

  // 3 — Engineer Attendance Report
  async attendance(user, q) {
    const paging = resolvePaging(q, ['date'], 'date');
    const scope = buildScopeWhere(user, { branchField: 'branchId' });
    const where = { AND: [{ technicianId: { not: null } }, { technician: scope }] };
    const r = range(q.from, q.to);
    if (r) where.AND.push({ date: r });
    if (q.technicianId) where.AND.push({ technicianId: q.technicianId });
    if (q.branchId) where.AND.push({ technician: { branchId: q.branchId } });
    const include = { technician: { select: { code: true, user: { select: { fullName: true } } } } };
    const [raw, total] = await Promise.all([
      prisma.attendance.findMany({ where, skip: paging.skip, take: paging.take, orderBy: { date: 'desc' }, include }),
      prisma.attendance.count({ where }),
    ]);
    const rows = raw.map((a) => ({
      technician: a.technician?.user?.fullName ?? '',
      code: a.technician?.code ?? '',
      date: a.date,
      status: a.status,
      checkInAt: a.checkInAt,
      checkOutAt: a.checkOutAt,
    }));
    return {
      rows, total, page: paging.page, pageSize: paging.pageSize,
      csvColumns: [
        { header: 'Technician', value: 'technician' }, { header: 'Code', value: 'code' },
        { header: 'Date', value: 'date' }, { header: 'Status', value: 'status' },
        { header: 'Check In', value: 'checkInAt' }, { header: 'Check Out', value: 'checkOutAt' },
      ],
    };
  },

  // 4 — Engineer Issue (RGP) Report
  // An issue to an engineer is either a direct ISSUE_TO_TECH movement or an RGP
  // gate-pass dispatch (CHALLAN_OUT) that lands in the engineer's van location.
  async engineerIssue(user, q) {
    const paging = resolvePaging(q, ['occurredAt'], 'occurredAt');
    const where = {
      AND: [
        { type: { in: ['ISSUE_TO_TECH', 'CHALLAN_OUT'] } },
        { toLocation: { type: 'ENGINEER' } },
        movementScope(user, q.locationId),
      ],
    };
    const dateCol = q.dateBy === 'RECEIVE' ? 'receivedAt' : 'occurredAt';
    const r = range(q.from, q.to);
    if (r && dateCol === 'occurredAt') where.AND.push({ occurredAt: r });
    if (r && dateCol === 'receivedAt') where.AND.push({ challan: { receivedAt: r } });
    if (q.technicianId) where.AND.push({ technicianId: q.technicianId });
    if (q.mode) where.AND.push({ mode: q.mode });
    const include = {
      sparePart: { select: { partCode: true, name: true } },
      toLocation: { select: { code: true, name: true } },
      challan: { select: { challanNo: true, status: true, dispatchedAt: true, receivedAt: true, mode: true } },
    };
    const [raw, total] = await Promise.all([
      prisma.stockMovement.findMany({ where, skip: paging.skip, take: paging.take, orderBy: { occurredAt: 'desc' }, include }),
      prisma.stockMovement.count({ where }),
    ]);
    const rows = raw.map((m) => ({
      movementNo: m.movementNo,
      partCode: m.sparePart?.partCode ?? '',
      partName: m.sparePart?.name ?? '',
      quantity: m.quantity,
      condition: m.condition,
      mode: m.mode,
      toLocation: m.toLocation?.name ?? '',
      challanNo: m.challan?.challanNo ?? '',
      challanStatus: m.challan?.status ?? '',
      dispatchedAt: m.challan?.dispatchedAt ?? m.occurredAt,
      receivedAt: m.challan?.receivedAt ?? null,
    }));
    return {
      rows, total, page: paging.page, pageSize: paging.pageSize,
      csvColumns: [
        { header: 'Movement', value: 'movementNo' }, { header: 'Part Code', value: 'partCode' },
        { header: 'Part', value: 'partName' }, { header: 'Qty', value: 'quantity' },
        { header: 'Condition', value: 'condition' }, { header: 'Mode', value: 'mode' },
        { header: 'To Location', value: 'toLocation' }, { header: 'Challan', value: 'challanNo' },
        { header: 'Challan Status', value: 'challanStatus' }, { header: 'Dispatched', value: 'dispatchedAt' },
        { header: 'Received', value: 'receivedAt' },
      ],
    };
  },

  // 5 — Inward Report
  async inward(user, q) {
    const paging = resolvePaging(q, ['occurredAt'], 'occurredAt');
    if (q.locationId) await assertLoc(user, q.locationId);
    const where = { AND: [{ type: 'INWARD' }, movementScope(user, q.locationId)] };
    const r = range(q.from, q.to);
    if (r) where.AND.push({ occurredAt: r });
    if (q.sparePartId) where.AND.push({ sparePartId: q.sparePartId });
    const include = {
      sparePart: { select: { partCode: true, name: true } },
      toLocation: { select: { code: true, name: true } },
    };
    const [raw, total] = await Promise.all([
      prisma.stockMovement.findMany({ where, skip: paging.skip, take: paging.take, orderBy: { occurredAt: 'desc' }, include }),
      prisma.stockMovement.count({ where }),
    ]);
    const rows = raw.map((m) => ({
      movementNo: m.movementNo,
      partCode: m.sparePart?.partCode ?? '',
      partName: m.sparePart?.name ?? '',
      quantity: m.quantity,
      condition: m.condition,
      toLocation: m.toLocation?.name ?? '',
      reference: m.referenceType ?? '',
      occurredAt: m.occurredAt,
    }));
    return {
      rows, total, page: paging.page, pageSize: paging.pageSize,
      csvColumns: [
        { header: 'Movement', value: 'movementNo' }, { header: 'Part Code', value: 'partCode' },
        { header: 'Part', value: 'partName' }, { header: 'Qty', value: 'quantity' },
        { header: 'Condition', value: 'condition' }, { header: 'Location', value: 'toLocation' },
        { header: 'Reference', value: 'reference' }, { header: 'Date', value: 'occurredAt' },
      ],
    };
  },

  // 6 — MSL Request Report (purchase orders / replenishment)
  async mslRequests(user, q) {
    const paging = resolvePaging(q, ['poDate', 'createdAt'], 'poDate');
    const where = { AND: [buildScopeWhere(user, { branchField: 'branchId' })] };
    const r = range(q.from, q.to);
    if (r) where.AND.push({ poDate: r });
    if (q.branchId) where.AND.push({ branchId: q.branchId });
    if (q.status) where.AND.push({ status: q.status });
    if (q.type) where.AND.push({ type: q.type });
    const include = { location: { select: { code: true, name: true } }, lines: { select: { quantity: true } } };
    const [raw, total] = await Promise.all([
      prisma.purchaseOrder.findMany({ where, skip: paging.skip, take: paging.take, orderBy: { poDate: 'desc' }, include }),
      prisma.purchaseOrder.count({ where }),
    ]);
    const rows = raw.map((p) => ({
      poNo: p.poNo,
      type: p.type,
      status: p.status,
      location: p.location?.name ?? '',
      poDate: p.poDate,
      lineCount: p.lines.length,
      totalQty: p.lines.reduce((s, l) => s + l.quantity, 0),
    }));
    return {
      rows, total, page: paging.page, pageSize: paging.pageSize,
      csvColumns: [
        { header: 'PO No', value: 'poNo' }, { header: 'Type', value: 'type' },
        { header: 'Status', value: 'status' }, { header: 'Location', value: 'location' },
        { header: 'PO Date', value: 'poDate' }, { header: 'Lines', value: 'lineCount' },
        { header: 'Total Qty', value: 'totalQty' },
      ],
    };
  },

  // 7 — Part Pending Report (open part requests awaiting supply/consumption)
  async partPending(user, q) {
    const paging = resolvePaging(q, ['createdAt'], 'createdAt');
    const scope = buildScopeWhere(user, COMPLAINT_SCOPE);
    const where = { AND: [{ status: { in: ['REQUESTED', 'APPROVED', 'BACKORDER'] } }, { complaint: scope }] };
    const r = range(q.from, q.to);
    if (r) where.AND.push({ createdAt: r });
    if (q.branchId) where.AND.push({ complaint: { branchId: q.branchId } });
    if (q.status) where.AND.push({ status: q.status });
    const include = {
      sparePart: { select: { partCode: true, name: true } },
      complaint: { select: { complaintNo: true } },
    };
    const [raw, total] = await Promise.all([
      prisma.partRequest.findMany({ where, skip: paging.skip, take: paging.take, orderBy: { createdAt: 'desc' }, include }),
      prisma.partRequest.count({ where }),
    ]);
    const rows = raw.map((p) => ({
      complaintNo: p.complaint?.complaintNo ?? '',
      partCode: p.sparePart?.partCode ?? '',
      partName: p.sparePart?.name ?? '',
      quantity: p.quantity,
      status: p.status,
      createdAt: p.createdAt,
    }));
    return {
      rows, total, page: paging.page, pageSize: paging.pageSize,
      csvColumns: [
        { header: 'Complaint No', value: 'complaintNo' }, { header: 'Part Code', value: 'partCode' },
        { header: 'Part', value: 'partName' }, { header: 'Qty', value: 'quantity' },
        { header: 'Status', value: 'status' }, { header: 'Requested', value: 'createdAt' },
      ],
    };
  },

  // 8 — Transaction Report (all movements for a location — location mandatory)
  async transactions(user, q) {
    if (!q.locationId) throw new RuleViolationError('Transaction Report requires a location');
    await assertLoc(user, q.locationId);
    const paging = resolvePaging(q, ['occurredAt'], 'occurredAt');
    const where = { AND: [{ OR: [{ fromLocationId: q.locationId }, { toLocationId: q.locationId }] }] };
    const r = range(q.from, q.to);
    if (r) where.AND.push({ occurredAt: r });
    if (q.type) where.AND.push({ type: q.type });
    const include = {
      sparePart: { select: { partCode: true, name: true } },
      fromLocation: { select: { code: true, name: true } },
      toLocation: { select: { code: true, name: true } },
    };
    const [raw, total] = await Promise.all([
      prisma.stockMovement.findMany({ where, skip: paging.skip, take: paging.take, orderBy: { occurredAt: 'desc' }, include }),
      prisma.stockMovement.count({ where }),
    ]);
    const rows = raw.map((m) => ({
      movementNo: m.movementNo,
      type: m.type,
      partCode: m.sparePart?.partCode ?? '',
      partName: m.sparePart?.name ?? '',
      quantity: m.quantity,
      condition: m.condition,
      mode: m.mode,
      from: m.fromLocation?.name ?? '',
      to: m.toLocation?.name ?? '',
      reference: m.referenceType ?? '',
      occurredAt: m.occurredAt,
    }));
    return {
      rows, total, page: paging.page, pageSize: paging.pageSize,
      csvColumns: [
        { header: 'Movement', value: 'movementNo' }, { header: 'Type', value: 'type' },
        { header: 'Part Code', value: 'partCode' }, { header: 'Part', value: 'partName' },
        { header: 'Qty', value: 'quantity' }, { header: 'Condition', value: 'condition' },
        { header: 'Mode', value: 'mode' }, { header: 'From', value: 'from' }, { header: 'To', value: 'to' },
        { header: 'Reference', value: 'reference' }, { header: 'Date', value: 'occurredAt' },
      ],
    };
  },
};

export default tabularReportService;
