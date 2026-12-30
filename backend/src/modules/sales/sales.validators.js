import { z } from 'zod';
import { paginationQuerySchema } from '../../lib/pagination.js';

const id = z.string().min(1);
const money = z.union([z.number(), z.string()]).refine((v) => !Number.isNaN(Number(v)), 'must be numeric');
const bool = z.union([z.boolean(), z.enum(['true', 'false'])]).optional();

const lineInput = z
  .object({
    itemKind: z.enum(['PRODUCT', 'SPARE_PART']),
    productModelId: id.optional(),
    sparePartId: id.optional(),
    quantity: z.coerce.number().int().positive().max(9999).default(1),
    discountType: z.enum(['NONE', 'FIXED', 'PERCENT']).optional(),
    discountValue: money.optional(),
    // A warranty / free line: given to the customer at no charge. Still records
    // the item (so stock is deducted) but charges nothing and skips price limits.
    noCharge: z.coerce.boolean().optional(),
  })
  .refine((l) => (l.itemKind === 'PRODUCT' ? !!l.productModelId : !!l.sparePartId), {
    message: 'PRODUCT lines need productModelId; SPARE_PART lines need sparePartId',
  });

// ---- Quotations -------------------------------------------------------------
export const quotationIdParam = { params: z.object({ id }) };

export const createQuotationSchema = {
  body: z.object({
    customerId: id,
    technicianId: id.optional(),
    branchId: id.optional(),
    complaintId: id.optional(),
    visitId: id.optional(),
    validUntil: z.coerce.date().optional(),
    notes: z.string().max(2000).optional(),
    interState: bool,
    lines: z.array(lineInput).min(1),
  }),
};

export const updateQuotationSchema = {
  params: z.object({ id }),
  body: z.object({
    lines: z.array(lineInput).min(1).optional(),
    validUntil: z.coerce.date().nullable().optional(),
    notes: z.string().max(2000).nullable().optional(),
    interState: bool,
  }),
};

export const listQuotationsSchema = {
  query: paginationQuerySchema.extend({
    status: z.enum(['DRAFT', 'PRESENTED', 'ACCEPTED', 'REJECTED', 'EXPIRED', 'CONVERTED']).optional(),
    customerId: id.optional(),
    technicianId: id.optional(),
    complaintId: id.optional(),
  }),
};

export const acceptQuotationSchema = {
  params: z.object({ id }),
  body: z.object({ acceptanceMethod: z.enum(['SIGNATURE', 'PHOTO', 'OTP']), acceptanceRef: z.string().min(1) }),
};

export const rejectQuotationSchema = {
  params: z.object({ id }),
  body: z.object({ reason: z.string().max(1000).optional() }),
};

// ---- Sales ------------------------------------------------------------------
export const saleIdParam = { params: z.object({ id }) };

// Cart editing on a draft bill: add one or more items, or remove one line.
export const addSaleLinesSchema = {
  params: z.object({ id }),
  body: z.object({ lines: z.array(lineInput).min(1), interState: bool }),
};
export const saleLineParam = { params: z.object({ id, lineId: id }) };

export const createSaleSchema = {
  body: z
    .object({
      quotationId: id.optional(),
      customerId: id.optional(),
      technicianId: id.optional(),
      branchId: id.optional(),
      complaintId: id.optional(),
      billingEntityId: id.optional(),
      interState: bool,
      lines: z.array(lineInput).optional(),
    })
    .refine((b) => (b.quotationId ? true : !!(b.customerId && b.lines && b.lines.length)), {
      message: 'Provide a quotationId, or a customerId with at least one line',
    }),
};

export const confirmSaleSchema = { params: z.object({ id }), body: z.object({ acceptanceRef: z.string().optional() }) };
export const invoiceSaleSchema = { params: z.object({ id }), body: z.object({ billingEntityId: id.optional() }) };

export const salePaymentSchema = {
  params: z.object({ id }),
  body: z.object({
    amount: money,
    method: z.enum(['CASH', 'UPI', 'CARD', 'BANK_TRANSFER', 'OTHER']).optional(),
    reference: z.string().max(120).optional(),
    receivedAt: z.coerce.date().optional(),
  }),
};

export const handoverSchema = {
  params: z.object({ id }),
  body: z.object({
    saleLineId: id,
    quantity: z.coerce.number().int().positive().max(9999),
    method: z.enum(['NONE', 'OTP', 'SIGNATURE', 'PHOTO']).optional(),
    confirmationRef: z.string().max(200).optional(),
    confirmedByName: z.string().max(200).optional(),
    notes: z.string().max(1000).optional(),
  }),
};

export const cancelSaleSchema = { params: z.object({ id }), body: z.object({ reason: z.string().max(1000).optional() }) };

export const listSalesSchema = {
  query: paginationQuerySchema.extend({
    status: z.enum(['DRAFT', 'CONFIRMED', 'INVOICED', 'HANDED_OVER', 'CANCELLED']).optional(),
    paymentStatus: z.enum(['PENDING', 'PARTIAL', 'COMPLETED', 'FAILED']).optional(),
    customerId: id.optional(),
    technicianId: id.optional(),
    complaintId: id.optional(),
  }),
};
