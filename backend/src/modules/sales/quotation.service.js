/**
 * Quotation service. A technician prepares a priced quotation for a customer;
 * the customer must explicitly ACCEPT (with a captured signature/photo artifact)
 * before it can convert to a sale. Pricing is always computed and validated on
 * the server (sales.pricing) and SNAPSHOTTED onto the lines, so a later
 * master-price change never alters a presented or accepted quotation.
 *
 * Lifecycle: DRAFT -> PRESENTED -> ACCEPTED | REJECTED | EXPIRED (-> CONVERTED
 * once a sale is created from it). Consent is never fabricated: ACCEPT requires a
 * real uploaded artifact (SIGNATURE/PHOTO); OTP acceptance is refused until an
 * SMS provider is configured.
 */
import { prisma } from '../../database/prismaClient.js';
import { salesRepository as repo } from './sales.repository.js';
import { buildRichLines, toQuotationLineData, resolveTechnician, salesScope, scopeWhere, assertScope } from './sales.common.js';
import { sumTotals } from './sales.pricing.js';
import { nextCode } from '../../lib/numbering.js';
import { writeAudit } from '../../lib/audit.js';
import { resolvePaging } from '../../lib/pagination.js';
import { NotFoundError, RuleViolationError, DependencyUnavailableError } from '../../lib/errors.js';

function markExpiredIfDue(q) {
  if ((q.status === 'DRAFT' || q.status === 'PRESENTED') && q.validUntil && new Date(q.validUntil) < new Date()) {
    return { ...q, status: 'EXPIRED', _expiredLazily: true };
  }
  return q;
}

export const quotationService = {
  async create(actor, user, input) {
    const customer = await repo.customerById(input.customerId);
    if (!customer) throw new NotFoundError('Customer');
    const tech = await resolveTechnician(user, input.technicianId);
    const branchId = input.branchId ?? tech.branchId ?? null;

    return prisma.$transaction(async (tx) => {
      const rich = await buildRichLines(tx, user, input.lines, Boolean(input.interState));
      const totals = sumTotals(rich);
      const quoteNo = await nextCode(tx, 'QUOTE', { defaultPrefix: 'QT', defaultPattern: '{prefix}{yy}{mm}{seq:6}' });
      const quotation = await repo.createQuotation(
        {
          quoteNo,
          status: 'DRAFT',
          customerId: customer.id,
          technicianId: tech.id,
          branchId,
          complaintId: input.complaintId ?? null,
          visitId: input.visitId ?? null,
          subtotal: totals.subtotal,
          discountTotal: totals.discountTotal,
          taxTotal: totals.taxTotal,
          grandTotal: totals.grandTotal,
          validUntil: input.validUntil ?? null,
          notes: input.notes ?? null,
          createdByUserId: user.id,
        },
        rich.map(toQuotationLineData),
        tx,
      );
      await writeAudit(tx, { ...actor, action: 'quotation.create', module: 'sales', entityType: 'Quotation', entityId: quotation.id, afterData: { quoteNo, grandTotal: String(totals.grandTotal), lines: rich.length } });
      return quotation;
    });
  },

  async list(user, query) {
    const sc = await salesScope(user);
    const paging = resolvePaging(query, ['createdAt', 'quoteNo', 'status', 'grandTotal'], 'createdAt');
    const where = { AND: [scopeWhere(sc)] };
    if (query.status) where.AND.push({ status: query.status });
    if (query.customerId) where.AND.push({ customerId: query.customerId });
    if (query.technicianId) where.AND.push({ technicianId: query.technicianId });
    if (query.complaintId) where.AND.push({ complaintId: query.complaintId });
    const { rows, total } = await repo.listQuotations({ where, skip: paging.skip, take: paging.take, orderBy: paging.orderBy });
    return { rows, total, page: paging.page, pageSize: paging.pageSize };
  },

  async getById(user, id) {
    const q = await repo.findQuotationById(id);
    if (!q) throw new NotFoundError('Quotation');
    assertScope(await salesScope(user), q);
    return markExpiredIfDue(q);
  },

  async update(actor, user, id, input) {
    const q = await repo.findQuotationById(id);
    if (!q) throw new NotFoundError('Quotation');
    assertScope(await salesScope(user), q);
    if (q.status !== 'DRAFT') throw new RuleViolationError(`Only a DRAFT quotation can be edited (this is ${q.status})`);

    return prisma.$transaction(async (tx) => {
      let totals = { subtotal: q.subtotal, discountTotal: q.discountTotal, taxTotal: q.taxTotal, grandTotal: q.grandTotal };
      if (input.lines) {
        const rich = await buildRichLines(tx, user, input.lines, Boolean(input.interState));
        totals = sumTotals(rich);
        await repo.replaceQuotationLines(id, rich.map(toQuotationLineData), tx);
      }
      const updated = await repo.updateQuotation(
        id,
        {
          ...(input.lines ? { subtotal: totals.subtotal, discountTotal: totals.discountTotal, taxTotal: totals.taxTotal, grandTotal: totals.grandTotal } : {}),
          ...(input.validUntil !== undefined ? { validUntil: input.validUntil } : {}),
          ...(input.notes !== undefined ? { notes: input.notes } : {}),
        },
        tx,
      );
      await writeAudit(tx, { ...actor, action: 'quotation.update', module: 'sales', entityType: 'Quotation', entityId: id, afterData: { lines: input.lines?.length } });
      return updated;
    });
  },

  async present(actor, user, id) {
    const q = await repo.findQuotationById(id);
    if (!q) throw new NotFoundError('Quotation');
    assertScope(await salesScope(user), q);
    if (q.status !== 'DRAFT') throw new RuleViolationError(`Only a DRAFT quotation can be presented (this is ${q.status})`);
    if (!q.lines.length) throw new RuleViolationError('Cannot present a quotation with no lines');
    if (q.validUntil && new Date(q.validUntil) < new Date()) throw new RuleViolationError('Quotation validity has already passed; extend it first');
    return prisma.$transaction(async (tx) => {
      const updated = await repo.updateQuotation(id, { status: 'PRESENTED', presentedAt: new Date() }, tx);
      await writeAudit(tx, { ...actor, action: 'quotation.present', module: 'sales', entityType: 'Quotation', entityId: id });
      return updated;
    });
  },

  /**
   * Record explicit customer acceptance. Requires a genuine captured artifact:
   * a SIGNATURE or PHOTO attachment (uploaded against this quotation). OTP
   * acceptance is refused until an SMS provider is wired — we never claim
   * consent we did not capture.
   */
  async accept(actor, user, id, { acceptanceMethod, acceptanceRef }) {
    const q = await repo.findQuotationById(id);
    if (!q) throw new NotFoundError('Quotation');
    assertScope(await salesScope(user), q);
    if (q.status !== 'PRESENTED') throw new RuleViolationError(`Only a PRESENTED quotation can be accepted (this is ${q.status})`);
    if (q.validUntil && new Date(q.validUntil) < new Date()) {
      await repo.updateQuotation(id, { status: 'EXPIRED' });
      throw new RuleViolationError('Quotation has expired; create a fresh one');
    }
    if (acceptanceMethod === 'OTP') {
      throw new DependencyUnavailableError('OTP acceptance needs an SMS provider (not configured). Capture a signature or photo instead.');
    }
    if (acceptanceMethod !== 'SIGNATURE' && acceptanceMethod !== 'PHOTO') {
      throw new RuleViolationError('Capture explicit consent: acceptanceMethod must be SIGNATURE or PHOTO');
    }
    const att = await repo.attachmentById(acceptanceRef);
    if (!att) throw new RuleViolationError('acceptanceRef must reference an uploaded signature/photo attachment');

    return prisma.$transaction(async (tx) => {
      const updated = await repo.updateQuotation(id, { status: 'ACCEPTED', acceptanceMethod, acceptanceRef, acceptedAt: new Date() }, tx);
      await writeAudit(tx, { ...actor, action: 'quotation.accept', module: 'sales', entityType: 'Quotation', entityId: id, afterData: { acceptanceMethod, acceptanceRef } });
      return updated;
    });
  },

  async reject(actor, user, id, { reason }) {
    const q = await repo.findQuotationById(id);
    if (!q) throw new NotFoundError('Quotation');
    assertScope(await salesScope(user), q);
    if (q.status !== 'PRESENTED' && q.status !== 'DRAFT') throw new RuleViolationError(`Cannot reject a ${q.status} quotation`);
    return prisma.$transaction(async (tx) => {
      const updated = await repo.updateQuotation(id, { status: 'REJECTED', rejectedReason: reason ?? null }, tx);
      await writeAudit(tx, { ...actor, action: 'quotation.reject', module: 'sales', entityType: 'Quotation', entityId: id, afterData: { reason: reason ?? null } });
      return updated;
    });
  },
};

export default quotationService;
