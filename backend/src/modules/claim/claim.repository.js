/**
 * Claims / financial data access: claim lines + history, payout matrix lookup,
 * proforma invoices, tax invoices (+ lines), credit notes, payments.
 */
import { prisma } from '../../database/prismaClient.js';

export const claimRepository = {
  // --- Claim lines -----------------------------------------------------------
  findClaimByComplaint(complaintId, client = prisma) {
    return client.claimLine.findUnique({ where: { complaintId } });
  },
  findClaimById(id, client = prisma) {
    return client.claimLine.findUnique({ where: { id }, include: { statusHistory: { orderBy: { changedAt: 'asc' } } } });
  },
  createClaim(data, client = prisma) {
    return client.claimLine.create({ data });
  },
  updateClaim(id, data, client = prisma) {
    return client.claimLine.update({ where: { id }, data });
  },
  addClaimHistory(data, client = prisma) {
    return client.claimStatusHistory.create({ data });
  },
  async listClaims({ where, skip, take }, client = prisma) {
    const [rows, total] = await Promise.all([
      client.claimLine.findMany({ where, skip, take, orderBy: { createdAt: 'desc' } }),
      client.claimLine.count({ where }),
    ]);
    return { rows, total };
  },
  listClaimsForProforma({ branchId, year, month }, client = prisma) {
    return client.claimLine.findMany({
      where: { branchId, claimPeriodYear: year, claimPeriodMonth: month, status: 'SSI_APPROVED', proformaInvoiceId: null },
    });
  },

  // --- Payout matrix ---------------------------------------------------------
  findActiveMatrix(now, client = prisma) {
    return client.payoutMatrix.findFirst({
      where: { status: 'ACTIVE', effectiveFrom: { lte: now }, OR: [{ effectiveTo: null }, { effectiveTo: { gte: now } }] },
      orderBy: { effectiveFrom: 'desc' },
      include: { rules: true },
    });
  },

  // --- Proforma --------------------------------------------------------------
  createProforma(data, client = prisma) {
    return client.proformaInvoice.create({ data });
  },
  findProformaById(id, client = prisma) {
    return client.proformaInvoice.findUnique({ where: { id }, include: { taxInvoices: true } });
  },
  async listProformas({ where, skip, take }, client = prisma) {
    const [rows, total] = await Promise.all([
      client.proformaInvoice.findMany({ where, skip, take, orderBy: { createdAt: 'desc' }, include: { taxInvoices: { select: { id: true, invoiceNo: true, status: true } } } }),
      client.proformaInvoice.count({ where }),
    ]);
    return { rows, total };
  },
  async listTaxInvoices({ where, skip, take }, client = prisma) {
    const [rows, total] = await Promise.all([
      client.taxInvoice.findMany({ where, skip, take, orderBy: { createdAt: 'desc' }, include: { payments: { select: { id: true, amount: true } }, creditNotes: { select: { id: true, amount: true } } } }),
      client.taxInvoice.count({ where }),
    ]);
    return { rows, total };
  },
  updateProforma(id, data, client = prisma) {
    return client.proformaInvoice.update({ where: { id }, data });
  },

  // --- Tax invoice -----------------------------------------------------------
  createTaxInvoice(data, client = prisma) {
    return client.taxInvoice.create({ data });
  },
  createTaxInvoiceLine(data, client = prisma) {
    return client.taxInvoiceLine.create({ data });
  },
  findTaxInvoiceById(id, client = prisma) {
    return client.taxInvoice.findUnique({ where: { id }, include: { lines: true, payments: true, creditNotes: true } });
  },
  updateTaxInvoice(id, data, client = prisma) {
    return client.taxInvoice.update({ where: { id }, data });
  },
  findActiveInvoiceForProforma(proformaInvoiceId, client = prisma) {
    return client.taxInvoice.findFirst({ where: { proformaInvoiceId, status: 'ISSUED' } });
  },

  // --- Credit notes / payments ----------------------------------------------
  createCreditNote(data, client = prisma) {
    return client.creditNote.create({ data });
  },
  createPayment(data, client = prisma) {
    return client.payment.create({ data });
  },
  findPaymentByReference(taxInvoiceId, reference, client = prisma) {
    return client.payment.findFirst({ where: { taxInvoiceId, reference } });
  },

  // --- Tax config ------------------------------------------------------------
  findTaxConfigById(id, client = prisma) {
    return client.gstTaxConfig.findUnique({ where: { id } });
  },
  findActiveTaxConfig(now, hsnCode, client = prisma) {
    return client.gstTaxConfig.findFirst({
      where: { isActive: true, effectiveFrom: { lte: now }, OR: [{ effectiveTo: null }, { effectiveTo: { gte: now } }], ...(hsnCode ? { hsnCode } : {}) },
      orderBy: { effectiveFrom: 'desc' },
    });
  },
};

export default claimRepository;
