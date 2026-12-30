/**
 * Sale service — the transactional spine of technician-led selling.
 *
 * A sale is created from an ACCEPTED quotation (preferred, consent already
 * captured) or directly with a captured-consent artifact. CONFIRM is the single
 * point that: deducts spare-part stock through the shared, versioned stock ledger
 * (no oversell, no double deduction), and computes commission entries from the
 * operator-configured rules (snapshotted, never assumed). INVOICE freezes a
 * number + billing entity; the line tax was snapshotted at pricing time. Payments
 * are idempotent by reference. Handover cannot happen before the sale is
 * invoiced, and never exceeds the sold quantity. CANCEL reverses stock and
 * commission forward (new movements / negative entries), never by editing
 * history.
 *
 * Finished-product (PRODUCT) lines are not deducted from the spare-parts stock
 * ledger — finished-goods inventory is a separate, not-yet-modelled concern; this
 * is recorded in the audit and documented, never silently assumed.
 */
import { prisma } from '../../database/prismaClient.js';
import { salesRepository as repo } from './sales.repository.js';
import { buildRichLines, toSaleLineData, resolveTechnician, salesScope, scopeWhere, assertScope } from './sales.common.js';
import { sumTotals, computeServiceCharge } from './sales.pricing.js';
import { commissionService } from '../commission/commission.service.js';
import { applyMovement, withConcurrencyRetry } from '../inventory/stockEngine.js';
import { nextCode } from '../../lib/numbering.js';
import { writeAudit } from '../../lib/audit.js';
import { resolvePaging } from '../../lib/pagination.js';
import { toMoney, Decimal } from '../../lib/money.js';
import { NotFoundError, RuleViolationError, ConflictError } from '../../lib/errors.js';

function quotationLineToSaleLine(l) {
  return {
    itemKind: l.itemKind,
    productModelId: l.productModelId,
    sparePartId: l.sparePartId,
    itemName: l.itemName,
    itemCode: l.itemCode,
    quantity: l.quantity,
    unitListPrice: l.unitListPrice,
    unitDiscount: l.unitDiscount,
    unitOfferPrice: l.unitOfferPrice,
    taxRatePct: l.taxRatePct,
    taxAmount: l.taxAmount,
    lineSubtotal: l.lineSubtotal,
    lineTotal: l.lineTotal,
  };
}

function paymentStatusFor(paid, grand) {
  const p = new Decimal(paid);
  if (p.lte(0)) return 'PENDING';
  if (p.gte(new Decimal(grand))) return 'COMPLETED';
  return 'PARTIAL';
}

/**
 * Recompute a draft bill's totals from its current lines plus the snapshotted
 * service charge, and persist them. Used after a cart edit (add/remove line).
 */
async function recomputeDraftTotals(tx, saleId) {
  const sale = await repo.findSaleById(saleId, tx);
  const lineTotals = sumTotals(sale.lines);
  const subtotal = toMoney(new Decimal(lineTotals.subtotal).plus(sale.serviceChargeTaxable ?? 0));
  const taxTotal = toMoney(new Decimal(lineTotals.taxTotal).plus(sale.serviceChargeTax ?? 0));
  const grandTotal = toMoney(new Decimal(subtotal).plus(taxTotal));
  return repo.updateSale(saleId, { subtotal, discountTotal: lineTotals.discountTotal, taxTotal, grandTotal }, tx);
}

export const saleService = {
  async create(actor, user, input) {
    // Mode A: convert an accepted quotation.
    if (input.quotationId) {
      const q = await repo.findQuotationById(input.quotationId);
      if (!q) throw new NotFoundError('Quotation');
      assertScope(await salesScope(user), q);
      if (q.status !== 'ACCEPTED') throw new RuleViolationError(`A sale can only be created from an ACCEPTED quotation (this is ${q.status})`);
      const dup = await repo.findSaleByQuotationId(q.id);
      if (dup) throw new ConflictError('A sale already exists for this quotation');

      return prisma.$transaction(async (tx) => {
        const saleNo = await nextCode(tx, 'SALE', { defaultPrefix: 'SO', defaultPattern: '{prefix}{yy}{mm}{seq:6}' });
        const sale = await repo.createSale(
          {
            saleNo,
            status: 'DRAFT',
            quotationId: q.id,
            customerId: q.customerId,
            technicianId: q.technicianId,
            branchId: q.branchId,
            complaintId: q.complaintId,
            billingEntityId: input.billingEntityId ?? (await repo.defaultBillingEntity(tx))?.id ?? null,
            subtotal: q.subtotal,
            discountTotal: q.discountTotal,
            taxTotal: q.taxTotal,
            grandTotal: q.grandTotal,
            createdByUserId: user.id,
          },
          q.lines.map(quotationLineToSaleLine),
          tx,
        );
        await repo.updateQuotation(q.id, { status: 'CONVERTED' }, tx);
        await writeAudit(tx, { ...actor, action: 'sale.create', module: 'sales', entityType: 'Sale', entityId: sale.id, afterData: { saleNo, fromQuotation: q.quoteNo } });
        return sale;
      });
    }

    // Mode B: direct sale (consent captured at confirm time).
    const customer = await repo.customerById(input.customerId);
    if (!customer) throw new NotFoundError('Customer');
    const tech = await resolveTechnician(user, input.technicianId);
    const branchId = input.branchId ?? tech.branchId ?? null;
    return prisma.$transaction(async (tx) => {
      // One bill per job: a service job carries a single live bill. Regenerating
      // it (the technician edits the cart and taps "Generate bill" again)
      // supersedes any earlier unfinalized (DRAFT) bill for the same complaint,
      // so drafts never pile up and admin approval can never confirm a job's
      // bill twice (double stock deduction / double commission). DRAFT sales
      // never touched stock or commission, so cancelling one is clean — no
      // restock, no reversal.
      if (input.complaintId) {
        const priorDrafts = await tx.sale.findMany({
          where: { complaintId: input.complaintId, status: 'DRAFT' },
          select: { id: true, saleNo: true },
        });
        for (const d of priorDrafts) {
          await repo.updateSale(d.id, { status: 'CANCELLED', cancelledAt: new Date(), cancelReason: 'Superseded by a regenerated bill' }, tx);
          await writeAudit(tx, { ...actor, action: 'sale.supersede', module: 'sales', entityType: 'Sale', entityId: d.id, afterData: { saleNo: d.saleNo, reason: 'replaced by regenerated bill' } });
        }
      }

      const rich = await buildRichLines(tx, user, input.lines, Boolean(input.interState));
      const lineTotals = sumTotals(rich);

      // Snapshot the complaint's service/labour charge onto this bill (if any).
      let svc = computeServiceCharge();
      if (input.complaintId) {
        const info = await repo.complaintBillingInfo(input.complaintId, tx);
        if (info?.serviceCharge != null && Number(info.serviceCharge) > 0) {
          svc = computeServiceCharge({
            amount: info.serviceCharge,
            gstPct: info.serviceChargeGstPct ?? 0,
            inclusive: info.serviceChargeGstInclusive ?? false,
          });
        }
      }
      const subtotal = toMoney(new Decimal(lineTotals.subtotal).plus(svc.taxable));
      const taxTotal = toMoney(new Decimal(lineTotals.taxTotal).plus(svc.tax));
      const grandTotal = toMoney(new Decimal(subtotal).plus(taxTotal));

      // Default the seller to the configured invoice billing entity so the bill
      // carries the company's GSTIN without the technician choosing one.
      let billingEntityId = input.billingEntityId ?? null;
      if (!billingEntityId) billingEntityId = (await repo.defaultBillingEntity(tx))?.id ?? null;

      const saleNo = await nextCode(tx, 'SALE', { defaultPrefix: 'SO', defaultPattern: '{prefix}{yy}{mm}{seq:6}' });
      const sale = await repo.createSale(
        {
          saleNo,
          status: 'DRAFT',
          customerId: customer.id,
          technicianId: tech.id,
          branchId,
          complaintId: input.complaintId ?? null,
          billingEntityId,
          subtotal,
          discountTotal: lineTotals.discountTotal,
          taxTotal,
          grandTotal,
          serviceChargeLabel: Number(svc.total) > 0 ? (input.serviceChargeLabel ?? 'Service / labour charge') : null,
          serviceChargeAmount: svc.amount,
          serviceChargeGstPct: svc.gstPct,
          serviceChargeGstInclusive: svc.inclusive,
          serviceChargeTaxable: svc.taxable,
          serviceChargeTax: svc.tax,
          createdByUserId: user.id,
        },
        rich.map(toSaleLineData),
        tx,
      );
      await writeAudit(tx, { ...actor, action: 'sale.create', module: 'sales', entityType: 'Sale', entityId: sale.id, afterData: { saleNo, lines: rich.length, serviceCharge: String(svc.total) } });
      return sale;
    });
  },

  /**
   * Add item(s) to a draft bill (the job's cart). The bill behaves like a cart:
   * items accumulate until the technician generates the final bill, and only a
   * DRAFT bill can be edited (once an admin confirms it, it is locked). Totals
   * are recomputed from all lines plus the snapshotted service charge; no PDF is
   * produced here.
   */
  async addLines(actor, user, saleId, input) {
    return prisma.$transaction(async (tx) => {
      const sale = await repo.findSaleById(saleId, tx);
      if (!sale) throw new NotFoundError('Sale');
      assertScope(await salesScope(user), sale);
      if (sale.status !== 'DRAFT') throw new RuleViolationError(`Only an unfinalized bill can be edited (this one is ${sale.status})`);
      const rich = await buildRichLines(tx, user, input.lines, Boolean(input.interState));
      await tx.saleLine.createMany({ data: rich.map((r) => ({ ...toSaleLineData(r), saleId: sale.id })) });
      const updated = await recomputeDraftTotals(tx, sale.id);
      await writeAudit(tx, { ...actor, action: 'sale.lines.add', module: 'sales', entityType: 'Sale', entityId: sale.id, afterData: { added: rich.length } });
      return updated;
    });
  },

  /**
   * Remove one line from a draft bill (cart). Emptying the cart entirely (no
   * lines left and no service charge) cancels the draft, so a job never carries
   * an empty bill.
   */
  async removeLine(actor, user, saleId, lineId) {
    return prisma.$transaction(async (tx) => {
      const sale = await repo.findSaleById(saleId, tx);
      if (!sale) throw new NotFoundError('Sale');
      assertScope(await salesScope(user), sale);
      if (sale.status !== 'DRAFT') throw new RuleViolationError(`Only an unfinalized bill can be edited (this one is ${sale.status})`);
      const line = sale.lines.find((l) => l.id === lineId);
      if (!line) throw new NotFoundError('Bill line');
      await tx.saleLine.delete({ where: { id: lineId } });
      const hasService = Number(sale.serviceChargeAmount ?? 0) > 0;
      if (sale.lines.length - 1 === 0 && !hasService) {
        const cancelled = await repo.updateSale(sale.id, { status: 'CANCELLED', cancelledAt: new Date(), cancelReason: 'Cart emptied' }, tx);
        await writeAudit(tx, { ...actor, action: 'sale.lines.remove', module: 'sales', entityType: 'Sale', entityId: sale.id, afterData: { lineId, emptied: true } });
        return cancelled;
      }
      const updated = await recomputeDraftTotals(tx, sale.id);
      await writeAudit(tx, { ...actor, action: 'sale.lines.remove', module: 'sales', entityType: 'Sale', entityId: sale.id, afterData: { lineId } });
      return updated;
    });
  },

  async list(user, query) {
    const sc = await salesScope(user);
    const paging = resolvePaging(query, ['createdAt', 'saleNo', 'status', 'grandTotal'], 'createdAt');
    const where = { AND: [scopeWhere(sc)] };
    if (query.status) where.AND.push({ status: query.status });
    if (query.customerId) where.AND.push({ customerId: query.customerId });
    if (query.technicianId) where.AND.push({ technicianId: query.technicianId });
    if (query.complaintId) where.AND.push({ complaintId: query.complaintId });
    if (query.paymentStatus) where.AND.push({ paymentStatus: query.paymentStatus });
    const { rows, total } = await repo.listSales({ where, skip: paging.skip, take: paging.take, orderBy: paging.orderBy });
    return { rows, total, page: paging.page, pageSize: paging.pageSize };
  },

  async getById(user, id) {
    const sale = await repo.findSaleById(id);
    if (!sale) throw new NotFoundError('Sale');
    assertScope(await salesScope(user), sale);
    return sale;
  },

  /** Confirm a DRAFT sale: deduct spare-part stock + compute commission. */
  async confirm(actor, user, id, input = {}) {
    const existing = await repo.findSaleById(id);
    if (!existing) throw new NotFoundError('Sale');
    assertScope(await salesScope(user), existing);
    if (existing.status !== 'DRAFT') throw new RuleViolationError(`Only a DRAFT sale can be confirmed (this is ${existing.status})`);

    // Consent gate: an accepted quotation, or a captured-consent artifact.
    if (existing.quotationId) {
      const q = await repo.findQuotationById(existing.quotationId);
      if (!q || (q.status !== 'ACCEPTED' && q.status !== 'CONVERTED')) {
        throw new RuleViolationError('The source quotation is not accepted; capture customer acceptance first');
      }
    } else {
      if (!input.acceptanceRef) throw new RuleViolationError('Capture customer acceptance (acceptanceRef) before confirming a direct sale');
      const att = await repo.attachmentById(input.acceptanceRef);
      if (!att) throw new RuleViolationError('acceptanceRef must reference an uploaded consent artifact');
    }

    const spareLines = existing.lines.filter((l) => l.itemKind === 'SPARE_PART' && l.sparePartId);
    let techLocationId = null;
    if (spareLines.length) {
      const loc = await repo.technicianStockLocation(existing.technicianId);
      if (!loc) throw new RuleViolationError('The technician has no stock location; cannot deduct spare-part stock for this sale');
      techLocationId = loc.id;
    }

    const result = await withConcurrencyRetry(() =>
      prisma.$transaction(async (tx) => {
        // 1) Deduct spare-part stock through the shared ledger (no oversell).
        for (const line of spareLines) {
          await applyMovement(tx, actor, {
            type: 'RETAIL_SALE',
            sparePartId: line.sparePartId,
            quantity: line.quantity,
            condition: 'FRESH',
            fromLocationId: techLocationId,
            referenceType: 'SALE',
            referenceId: existing.id,
            technicianId: existing.technicianId,
            note: `Sale ${existing.saleNo}`,
          });
        }
        const sale = await repo.updateSale(id, { status: 'CONFIRMED', confirmedAt: new Date() }, tx);

        // 2) Commission — one entry per line from the single most-specific active rule.
        const catMap = await repo.productCategoryMap(sale.lines.map((l) => l.productModelId), tx);
        const commissionLines = sale.lines.map((l) => ({
          id: l.id,
          itemKind: l.itemKind,
          productModelId: l.productModelId,
          sparePartId: l.sparePartId,
          categoryId: l.productModelId ? catMap[l.productModelId] ?? null : null,
          unitListPrice: l.unitListPrice,
          quantity: l.quantity,
          lineSubtotal: l.lineSubtotal,
        }));
        const commission = await commissionService.computeForSale(tx, actor, { sale, lines: commissionLines });

        await writeAudit(tx, { ...actor, action: 'sale.confirm', module: 'sales', entityType: 'Sale', entityId: id, afterData: { sparePartLines: spareLines.length, productLines: sale.lines.length - spareLines.length, commissionEntries: commission.entries.length, commissionWarnings: commission.warnings } });
        return { sale, commission };
      }),
    );
    return result;
  },

  /**
   * Finalize every DRAFT bill raised on a complaint, driven by the manager's
   * approval of the job. The admin's approval is the authorization (no separate
   * customer-signature step), so this skips the standalone consent gate. It runs
   * INSIDE the caller's transaction, so stock + commission commit atomically with
   * the approval. Deducts spare-part van stock (products have no stock model) and
   * records sale commission, exactly like confirm(). Idempotent: once confirmed a
   * sale is no longer DRAFT, and commission is keyed per sale line.
   */
  async confirmDraftSalesForComplaint(tx, actor, complaintId) {
    const drafts = await tx.sale.findMany({ where: { complaintId, status: 'DRAFT' }, include: { lines: true } });
    const results = [];
    for (const sale of drafts) {
      const spareLines = sale.lines.filter((l) => l.itemKind === 'SPARE_PART' && l.sparePartId);
      let techLocationId = null;
      if (spareLines.length) {
        const loc = await repo.technicianStockLocation(sale.technicianId);
        if (!loc) throw new RuleViolationError(`Cannot finalize bill ${sale.saleNo}: the technician has no stock location to deduct spare parts from`);
        techLocationId = loc.id;
      }
      for (const line of spareLines) {
        await applyMovement(tx, actor, {
          type: 'RETAIL_SALE',
          sparePartId: line.sparePartId,
          quantity: line.quantity,
          condition: 'FRESH',
          fromLocationId: techLocationId,
          referenceType: 'SALE',
          referenceId: sale.id,
          technicianId: sale.technicianId,
          note: `Sale ${sale.saleNo} (approved)`,
        });
      }
      const updated = await repo.updateSale(sale.id, { status: 'CONFIRMED', confirmedAt: new Date() }, tx);
      const catMap = await repo.productCategoryMap(sale.lines.map((l) => l.productModelId), tx);
      const commissionLines = sale.lines.map((l) => ({
        id: l.id,
        itemKind: l.itemKind,
        productModelId: l.productModelId,
        sparePartId: l.sparePartId,
        categoryId: l.productModelId ? catMap[l.productModelId] ?? null : null,
        unitListPrice: l.unitListPrice,
        quantity: l.quantity,
        lineSubtotal: l.lineSubtotal,
      }));
      const commission = await commissionService.computeForSale(tx, actor, { sale: updated, lines: commissionLines });
      await writeAudit(tx, { ...actor, action: 'sale.confirm.approval', module: 'sales', entityType: 'Sale', entityId: sale.id, afterData: { saleNo: sale.saleNo, viaApproval: true, commissionEntries: commission.entries.length } });
      results.push({ saleId: sale.id, saleNo: sale.saleNo });
    }
    return results;
  },

  async invoice(actor, user, id, input = {}) {
    const sale = await repo.findSaleById(id);
    if (!sale) throw new NotFoundError('Sale');
    assertScope(await salesScope(user), sale);
    if (sale.status !== 'CONFIRMED') throw new RuleViolationError(`Only a CONFIRMED sale can be invoiced (this is ${sale.status})`);

    return prisma.$transaction(async (tx) => {
      const invoiceNo = await nextCode(tx, 'SALEINV', { defaultPrefix: 'SINV', defaultPattern: '{prefix}{yy}{mm}{seq:6}' });
      const updated = await repo.updateSale(
        id,
        { status: 'INVOICED', invoiceNo, invoicedAt: new Date(), ...(input.billingEntityId ? { billingEntityId: input.billingEntityId } : {}) },
        tx,
      );
      await writeAudit(tx, { ...actor, action: 'sale.invoice', module: 'sales', entityType: 'Sale', entityId: id, afterData: { invoiceNo, total: String(sale.grandTotal) } });
      return updated;
    });
  },

  async recordPayment(actor, user, id, input) {
    const sale = await repo.findSaleById(id);
    if (!sale) throw new NotFoundError('Sale');
    assertScope(await salesScope(user), sale);
    if (!['CONFIRMED', 'INVOICED', 'HANDED_OVER'].includes(sale.status)) {
      throw new RuleViolationError(`Cannot record a payment on a ${sale.status} sale`);
    }
    if (input.reference) {
      const dup = await repo.findPaymentByReference(id, input.reference);
      if (dup) throw new ConflictError('A payment with this reference is already recorded for this sale');
    }
    try {
      return await prisma.$transaction(async (tx) => {
        await repo.createPayment(
          { saleId: id, amount: toMoney(input.amount), method: input.method ?? 'CASH', reference: input.reference ?? null, receivedByUserId: user.id, receivedAt: input.receivedAt ?? new Date() },
          tx,
        );
        const agg = await repo.sumPayments(id, tx);
        const paid = toMoney(agg._sum.amount ?? 0);
        const updated = await repo.updateSale(id, { paidAmount: paid, paymentStatus: paymentStatusFor(paid, sale.grandTotal) }, tx);
        await writeAudit(tx, { ...actor, action: 'sale.payment', module: 'sales', entityType: 'Sale', entityId: id, afterData: { amount: String(input.amount), paid: String(paid) } });
        return updated;
      });
    } catch (err) {
      if (err?.code === 'P2002') throw new ConflictError('A payment with this reference is already recorded for this sale');
      throw err;
    }
  },

  async handover(actor, user, id, input) {
    const sale = await repo.findSaleById(id);
    if (!sale) throw new NotFoundError('Sale');
    assertScope(await salesScope(user), sale);
    if (!['INVOICED', 'HANDED_OVER'].includes(sale.status)) {
      throw new RuleViolationError('Items can only be handed over after the sale is invoiced');
    }
    const line = sale.lines.find((l) => l.id === input.saleLineId);
    if (!line) throw new NotFoundError('Sale line');
    const already = await repo.handedOverQtyForLine(line.id);
    const done = (already._sum.quantity ?? 0) + input.quantity;
    if (done > line.quantity) throw new RuleViolationError(`Handover quantity exceeds the sold quantity (${line.quantity})`);
    if (input.method && input.method !== 'NONE' && input.confirmationRef) {
      const att = await repo.attachmentById(input.confirmationRef);
      if (!att) throw new RuleViolationError('confirmationRef must reference an uploaded signature/photo attachment');
    }

    return prisma.$transaction(async (tx) => {
      const h = await repo.createHandover(
        { saleId: id, saleLineId: line.id, quantity: input.quantity, method: input.method ?? 'NONE', confirmationRef: input.confirmationRef ?? null, confirmedByName: input.confirmedByName ?? null, technicianId: sale.technicianId, notes: input.notes ?? null },
        tx,
      );
      await repo.updateSaleLine(line.id, { handedOverQty: done }, tx);
      // Mark the sale fully handed over when every line is complete.
      const fresh = await repo.findSaleById(id, tx);
      const allDone = fresh.lines.every((l) => (l.id === line.id ? done : l.handedOverQty) >= l.quantity);
      let updated = fresh;
      if (allDone && fresh.status === 'INVOICED') updated = await repo.updateSale(id, { status: 'HANDED_OVER' }, tx);
      await writeAudit(tx, { ...actor, action: 'sale.handover', module: 'sales', entityType: 'Sale', entityId: id, afterData: { saleLineId: line.id, quantity: input.quantity, method: input.method ?? 'NONE', allDone } });
      return { handover: h, sale: updated };
    });
  },

  async cancel(actor, user, id, input = {}) {
    const sale = await repo.findSaleById(id);
    if (!sale) throw new NotFoundError('Sale');
    assertScope(await salesScope(user), sale);
    if (sale.status === 'CANCELLED') throw new RuleViolationError('Sale is already cancelled');

    const needsRestock = ['CONFIRMED', 'INVOICED', 'HANDED_OVER'].includes(sale.status);
    const spareLines = needsRestock ? sale.lines.filter((l) => l.itemKind === 'SPARE_PART' && l.sparePartId) : [];
    let techLocationId = null;
    if (spareLines.length) {
      const loc = await repo.technicianStockLocation(sale.technicianId);
      techLocationId = loc?.id ?? null;
    }

    return withConcurrencyRetry(() =>
      prisma.$transaction(async (tx) => {
        // Restock spare parts forward (positive adjustment to the technician's van).
        for (const line of spareLines) {
          if (!techLocationId) break;
          await applyMovement(tx, actor, {
            type: 'ADJUSTMENT',
            sparePartId: line.sparePartId,
            quantity: line.quantity, // positive -> add back
            condition: 'FRESH',
            toLocationId: techLocationId,
            referenceType: 'SALE_CANCEL',
            referenceId: sale.id,
            technicianId: sale.technicianId,
            note: `Cancel ${sale.saleNo}`,
          });
        }
        // Reverse commission forward (negative entries).
        if (needsRestock) await commissionService.reverseForSale(tx, actor, id, input.reason ?? 'sale cancelled');
        const updated = await repo.updateSale(id, { status: 'CANCELLED', cancelledAt: new Date(), cancelReason: input.reason ?? null }, tx);
        await writeAudit(tx, { ...actor, action: 'sale.cancel', module: 'sales', entityType: 'Sale', entityId: id, afterData: { reason: input.reason ?? null, restocked: spareLines.length } });
        return updated;
      }),
    );
  },
};

export default saleService;
