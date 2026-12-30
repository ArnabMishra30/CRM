import { z } from 'zod';
import { paginationQuerySchema } from '../../lib/pagination.js';

const id = z.string().min(1);
const money = z.number().nonnegative();

export const claimIdParam = { params: z.object({ id }) };
export const proformaIdParam = { params: z.object({ proformaInvoiceId: id }) };
export const invoiceIdParam = { params: z.object({ taxInvoiceId: id }) };

export const createEligibleSchema = {
  body: z.object({ complaintId: id }),
};

export const reasonNoteSchema = {
  params: z.object({ id }),
  body: z.object({ reasonCodeId: id.optional(), note: z.string().max(1000).optional() }).default({}),
};

export const noteSchema = {
  params: z.object({ id }),
  body: z.object({ note: z.string().max(1000).optional() }).default({}),
};

export const listClaimsSchema = {
  query: paginationQuerySchema.extend({
    status: z.enum(['ELIGIBLE', 'SUBMITTED', 'RESUBMITTED', 'SSI_APPROVED', 'SSI_REJECTED', 'CLAIMED', 'UNDER_REVIEW', 'EXCLUDED']).optional(),
    branchId: id.optional(),
    year: z.coerce.number().int().optional(),
    month: z.coerce.number().int().min(1).max(12).optional(),
  }),
};

export const listProformasSchema = {
  query: paginationQuerySchema.extend({
    branchId: id.optional(),
    year: z.coerce.number().int().optional(),
    month: z.coerce.number().int().min(1).max(12).optional(),
    status: z.enum(['GENERATED', 'SUBMITTED', 'APPROVED', 'REJECTED', 'INVOICED', 'CANCELLED']).optional(),
  }),
};

export const listInvoicesSchema = {
  query: paginationQuerySchema.extend({
    branchId: id.optional(),
    status: z.enum(['ISSUED', 'REVISED', 'CANCELLED']).optional(),
  }),
};

export const generateProformaSchema = {
  body: z.object({
    branchId: id,
    year: z.number().int().min(2000).max(2100),
    month: z.number().int().min(1).max(12),
  }),
};

export const issueInvoiceSchema = {
  params: z.object({ proformaInvoiceId: id }),
  body: z.object({
    billingEntityId: id,
    gstTaxConfigId: id.optional(),
    placeOfSupply: z.string().max(80).optional(),
    interState: z.boolean().optional(),
    invoiceDate: z.coerce.date().optional(),
    hsnCode: z.string().max(20).optional(),
    description: z.string().max(200).optional(),
  }),
};

export const reviseInvoiceSchema = {
  params: z.object({ taxInvoiceId: id }),
  body: z.object({
    billingEntityId: id.optional(),
    gstTaxConfigId: id.optional(),
    placeOfSupply: z.string().max(80).optional(),
    interState: z.boolean().optional(),
    invoiceDate: z.coerce.date().optional(),
    subtotal: money.optional(),
    hsnCode: z.string().max(20).optional(),
    description: z.string().max(200).optional(),
  }).default({}),
};

export const creditNoteSchema = {
  params: z.object({ taxInvoiceId: id }),
  body: z.object({ amount: money, reasonCodeId: id.optional(), note: z.string().max(1000).optional() }),
};

export const paymentSchema = {
  params: z.object({ taxInvoiceId: id }),
  body: z.object({
    amount: money,
    tdsAmount: money.optional(),
    adjustmentAmount: money.optional(),
    mode: z.string().max(40).optional(),
    reference: z.string().max(120).optional(),
    receivedAt: z.coerce.date().optional(),
    note: z.string().max(1000).optional(),
  }),
};
