/**
 * Financial-documents service: proforma invoices, tax invoices (with revisions),
 * credit notes and payments.
 *
 * Tax-invoice REVISIONS (Prompt 3.1): a proforma may have many tax invoices over
 * time but at most ONE active (status=ISSUED), enforced by a PostgreSQL partial
 * unique index. Revising supersedes the current invoice: within one transaction
 * the active invoice is set to REVISED FIRST, then the new invoice is inserted as
 * ISSUED with revisedFromId chaining it to the one it replaces — so history is
 * preserved and the "one active" rule is never momentarily violated. Financial
 * rows are corrected FORWARD (credit note / new revision), never edited in place;
 * the DB also revokes UPDATE/DELETE on these tables from the app role.
 *
 * Tax rates come from the configurable GstTaxConfig (effective-dated) — never
 * hardcoded.
 */
import { prisma } from '../../database/prismaClient.js';
import { claimRepository } from './claim.repository.js';
import { nextCode } from '../../lib/numbering.js';
import { writeAudit } from '../../lib/audit.js';
import { notifyUser } from '../../events/notify.js';
import { assertInScope } from '../../lib/scope.js';
import { resolvePaging } from '../../lib/pagination.js';
import { toMoney, percentOf, sumMoney, Decimal } from '../../lib/money.js';
import { NotFoundError, ConflictError, RuleViolationError } from '../../lib/errors.js';

async function resolveTaxConfig(tx, { gstTaxConfigId, hsnCode }) {
  const now = new Date();
  const config = gstTaxConfigId
    ? await claimRepository.findTaxConfigById(gstTaxConfigId, tx)
    : await claimRepository.findActiveTaxConfig(now, hsnCode, tx);
  if (!config) throw new RuleViolationError('No applicable GST tax configuration found; configure GstTaxConfig first');
  return config;
}

function computeTax({ subtotal, config, interState }) {
  const taxable = toMoney(subtotal);
  if (interState) {
    const igst = percentOf(taxable, config.igstRate);
    return { cgst: toMoney(0), sgst: toMoney(0), igst, total: toMoney(new Decimal(taxable).add(igst)) };
  }
  const cgst = percentOf(taxable, config.cgstRate);
  const sgst = percentOf(taxable, config.sgstRate);
  return { cgst, sgst, igst: toMoney(0), total: toMoney(new Decimal(taxable).add(cgst).add(sgst)) };
}

export const invoiceService = {
  async generateProforma(actor, user, { branchId, year, month }) {
    assertInScope(user, { branchId }, { resource: 'branch' });
    const claims = await claimRepository.listClaimsForProforma({ branchId, year, month });
    if (claims.length === 0) throw new RuleViolationError('No SSI-approved, un-invoiced claims for this branch and period');

    const total = sumMoney(claims.map((c) => c.appliedPayoutAmount));

    try {
      return await prisma.$transaction(async (tx) => {
        const piNo = await nextCode(tx, 'PI', { defaultPrefix: 'PI', defaultPattern: '{prefix}{yy}{mm}{seq:5}' });
        const proforma = await claimRepository.createProforma(
          { piNo, branchId, claimPeriodYear: year, claimPeriodMonth: month, status: 'GENERATED', totalAmount: total, callCount: claims.length, generatedByUserId: user.id },
          tx,
        );
        for (const c of claims) {
          await claimRepository.updateClaim(c.id, { proformaInvoiceId: proforma.id }, tx);
        }
        await writeAudit(tx, { ...actor, action: 'proforma.generate', module: 'claim', entityType: 'ProformaInvoice', entityId: proforma.id, afterData: { branchId, year, month, callCount: claims.length, total: String(total) } });
        return proforma;
      });
    } catch (err) {
      if (err?.code === 'P2002') throw new ConflictError('A proforma already exists for this branch and period');
      throw err;
    }
  },

  async issueTaxInvoice(actor, user, proformaInvoiceId, input) {
    const proforma = await claimRepository.findProformaById(proformaInvoiceId);
    if (!proforma) throw new NotFoundError('Proforma invoice');
    assertInScope(user, { branchId: proforma.branchId }, { resource: 'proforma' });

    const active = await claimRepository.findActiveInvoiceForProforma(proformaInvoiceId);
    if (active) throw new ConflictError('An active tax invoice already exists for this proforma; revise it instead');

    return prisma.$transaction(async (tx) => {
      const config = await resolveTaxConfig(tx, { gstTaxConfigId: input.gstTaxConfigId, hsnCode: input.hsnCode });
      const subtotal = toMoney(proforma.totalAmount);
      const tax = computeTax({ subtotal, config, interState: Boolean(input.interState) });
      const invoiceNo = await nextCode(tx, 'INVOICE', { defaultPrefix: 'INV', defaultPattern: '{prefix}{yy}{mm}{seq:5}' });

      const invoice = await claimRepository.createTaxInvoice(
        {
          invoiceNo,
          proformaInvoiceId,
          billingEntityId: input.billingEntityId,
          status: 'ISSUED',
          invoiceDate: input.invoiceDate ?? new Date(),
          placeOfSupply: input.placeOfSupply ?? null,
          subtotal,
          cgstAmount: tax.cgst,
          sgstAmount: tax.sgst,
          igstAmount: tax.igst,
          totalAmount: tax.total,
        },
        tx,
      );
      await claimRepository.createTaxInvoiceLine(
        {
          taxInvoiceId: invoice.id,
          description: input.description ?? 'Service labour claim',
          hsnCode: input.hsnCode ?? config.hsnCode ?? null,
          quantity: proforma.callCount || 1,
          unitAmount: proforma.callCount ? toMoney(new Decimal(subtotal).div(proforma.callCount)) : subtotal,
          taxableAmount: subtotal,
          cgstRate: config.cgstRate,
          sgstRate: config.sgstRate,
          igstRate: input.interState ? config.igstRate : toMoney(0),
          lineTotal: tax.total,
        },
        tx,
      );
      await claimRepository.updateProforma(proformaInvoiceId, { status: 'INVOICED' }, tx);
      await writeAudit(tx, { ...actor, action: 'taxinvoice.issue', module: 'claim', entityType: 'TaxInvoice', entityId: invoice.id, afterData: { invoiceNo, total: String(tax.total) } });
      return invoice;
    });
  },

  async reviseTaxInvoice(actor, user, taxInvoiceId, input) {
    const old = await claimRepository.findTaxInvoiceById(taxInvoiceId);
    if (!old) throw new NotFoundError('Tax invoice');
    if (old.status !== 'ISSUED') throw new RuleViolationError(`Only the active (ISSUED) invoice can be revised (is ${old.status})`);
    const proforma = await claimRepository.findProformaById(old.proformaInvoiceId);
    assertInScope(user, { branchId: proforma.branchId }, { resource: 'proforma' });

    return prisma.$transaction(async (tx) => {
      // 1) retire the current invoice FIRST so only one ISSUED exists at any time.
      await claimRepository.updateTaxInvoice(taxInvoiceId, { status: 'REVISED' }, tx);

      const config = await resolveTaxConfig(tx, { gstTaxConfigId: input.gstTaxConfigId, hsnCode: input.hsnCode ?? old.lines[0]?.hsnCode });
      const subtotal = toMoney(input.subtotal ?? old.subtotal);
      const tax = computeTax({ subtotal, config, interState: Boolean(input.interState) });
      const invoiceNo = await nextCode(tx, 'INVOICE', { defaultPrefix: 'INV', defaultPattern: '{prefix}{yy}{mm}{seq:5}' });

      const revised = await claimRepository.createTaxInvoice(
        {
          invoiceNo,
          proformaInvoiceId: old.proformaInvoiceId,
          billingEntityId: input.billingEntityId ?? old.billingEntityId,
          status: 'ISSUED',
          invoiceDate: input.invoiceDate ?? new Date(),
          placeOfSupply: input.placeOfSupply ?? old.placeOfSupply,
          subtotal,
          cgstAmount: tax.cgst,
          sgstAmount: tax.sgst,
          igstAmount: tax.igst,
          totalAmount: tax.total,
          revisedFromId: taxInvoiceId,
        },
        tx,
      );
      await claimRepository.createTaxInvoiceLine(
        {
          taxInvoiceId: revised.id,
          description: input.description ?? old.lines[0]?.description ?? 'Service labour claim (revised)',
          hsnCode: input.hsnCode ?? old.lines[0]?.hsnCode ?? config.hsnCode ?? null,
          quantity: old.lines[0]?.quantity ?? 1,
          unitAmount: subtotal,
          taxableAmount: subtotal,
          cgstRate: config.cgstRate,
          sgstRate: config.sgstRate,
          igstRate: input.interState ? config.igstRate : toMoney(0),
          lineTotal: tax.total,
        },
        tx,
      );
      await writeAudit(tx, { ...actor, action: 'taxinvoice.revise', module: 'claim', entityType: 'TaxInvoice', entityId: revised.id, beforeData: { revisedFromId: taxInvoiceId }, afterData: { invoiceNo } });
      return revised;
    });
  },

  async issueCreditNote(actor, user, taxInvoiceId, { amount, reasonCodeId, note }) {
    const invoice = await claimRepository.findTaxInvoiceById(taxInvoiceId);
    if (!invoice) throw new NotFoundError('Tax invoice');
    const proforma = await claimRepository.findProformaById(invoice.proformaInvoiceId);
    assertInScope(user, { branchId: proforma.branchId }, { resource: 'proforma' });
    if (toMoney(amount).gt(toMoney(invoice.totalAmount))) {
      throw new RuleViolationError('Credit note cannot exceed the invoice total');
    }

    return prisma.$transaction(async (tx) => {
      const creditNoteNo = await nextCode(tx, 'CREDITNOTE', { defaultPrefix: 'CN', defaultPattern: '{prefix}{yy}{mm}{seq:5}' });
      const cn = await claimRepository.createCreditNote(
        { creditNoteNo, taxInvoiceId, amount: toMoney(amount), reasonCodeId: reasonCodeId ?? null, issuedByUserId: user.id, note: note ?? null },
        tx,
      );
      await writeAudit(tx, { ...actor, action: 'creditnote.issue', module: 'claim', entityType: 'CreditNote', entityId: cn.id, afterData: { amount: String(amount), taxInvoiceId } });
      return cn;
    });
  },

  async recordPayment(actor, user, taxInvoiceId, input) {
    const invoice = await claimRepository.findTaxInvoiceById(taxInvoiceId);
    if (!invoice) throw new NotFoundError('Tax invoice');
    const proforma = await claimRepository.findProformaById(invoice.proformaInvoiceId);
    assertInScope(user, { branchId: proforma.branchId }, { resource: 'proforma' });

    // Idempotency / duplicate-payment prevention: a payment reference is the
    // natural idempotency key (a bank/UTR ref), so the same reference can be
    // recorded against a given invoice at most once.
    if (input.reference) {
      const dup = await claimRepository.findPaymentByReference(taxInvoiceId, input.reference);
      if (dup) throw new ConflictError('A payment with this reference is already recorded for this invoice');
    }

    try {
      return await prisma.$transaction(async (tx) => {
        const paymentNo = await nextCode(tx, 'PAYMENT', { defaultPrefix: 'PMT', defaultPattern: '{prefix}{yy}{mm}{seq:6}' });
        const payment = await claimRepository.createPayment(
          {
            paymentNo,
            taxInvoiceId,
            amount: toMoney(input.amount),
            tdsAmount: toMoney(input.tdsAmount ?? 0),
            adjustmentAmount: toMoney(input.adjustmentAmount ?? 0),
            mode: input.mode ?? null,
            reference: input.reference ?? null,
            receivedAt: input.receivedAt ?? new Date(),
            recordedByUserId: user.id,
            note: input.note ?? null,
          },
          tx,
        );
        await writeAudit(tx, { ...actor, action: 'payment.record', module: 'claim', entityType: 'Payment', entityId: payment.id, afterData: { amount: String(input.amount), taxInvoiceId } });
        if (proforma.generatedByUserId && proforma.generatedByUserId !== user.id) {
          await notifyUser(tx, { userId: proforma.generatedByUserId, title: `Payment recorded on ${invoice.invoiceNo}`, body: `A payment of ${String(input.amount)} was recorded.`, category: 'FINANCE', entityType: 'TaxInvoice', entityId: taxInvoiceId });
        }
        return payment;
      });
    } catch (err) {
      if (err?.code === 'P2002') throw new ConflictError('A payment with this reference is already recorded for this invoice');
      throw err;
    }
  },

  async getInvoice(user, taxInvoiceId) {
    const invoice = await claimRepository.findTaxInvoiceById(taxInvoiceId);
    if (!invoice) throw new NotFoundError('Tax invoice');
    const proforma = await claimRepository.findProformaById(invoice.proformaInvoiceId);
    assertInScope(user, { branchId: proforma.branchId }, { resource: 'proforma' });
    // Settlement summary (reconciliation): outstanding = total - payments - credit notes.
    const paid = sumMoney((invoice.payments ?? []).map((p) => p.amount));
    const credited = sumMoney((invoice.creditNotes ?? []).map((c) => c.amount));
    const outstanding = toMoney(new Decimal(toMoney(invoice.totalAmount)).sub(paid).sub(credited));
    const settlement = {
      totalAmount: String(invoice.totalAmount),
      paidAmount: String(paid),
      creditedAmount: String(credited),
      outstandingAmount: String(outstanding),
      status: Number(outstanding) <= 0 ? 'SETTLED' : Number(paid) > 0 ? 'PARTIAL' : 'UNPAID',
    };
    return { ...invoice, settlement };
  },

  async listProformas(user, query) {
    const paging = resolvePaging(query, ['createdAt', 'status'], 'createdAt');
    const where = {};
    if (query.branchId) where.branchId = query.branchId;
    if (query.year) where.claimPeriodYear = query.year;
    if (query.month) where.claimPeriodMonth = query.month;
    if (query.status) where.status = query.status;
    const { rows, total } = await claimRepository.listProformas({ where, skip: paging.skip, take: paging.take });
    return { rows, total, page: paging.page, pageSize: paging.pageSize };
  },

  async getProforma(user, id) {
    const proforma = await claimRepository.findProformaById(id);
    if (!proforma) throw new NotFoundError('Proforma invoice');
    assertInScope(user, { branchId: proforma.branchId }, { resource: 'proforma' });
    return proforma;
  },

  async listTaxInvoices(user, query) {
    const paging = resolvePaging(query, ['createdAt', 'status'], 'createdAt');
    const where = {};
    // TaxInvoice has no branchId column; branch lives on its proforma.
    if (query.branchId) where.proformaInvoice = { branchId: query.branchId };
    if (query.status) where.status = query.status;
    const { rows, total } = await claimRepository.listTaxInvoices({ where, skip: paging.skip, take: paging.take });
    return { rows, total, page: paging.page, pageSize: paging.pageSize };
  },
};

export default invoiceService;
