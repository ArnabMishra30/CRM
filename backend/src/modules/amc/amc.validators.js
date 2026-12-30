import { z } from 'zod';
import { paginationQuerySchema } from '../../lib/pagination.js';

const id = z.string().min(1);
const money = z.number().nonnegative();

export const eligibilitySchema = {
  query: z.object({ customerId: id, productModelId: id.optional(), at: z.coerce.date().optional() }),
};

export const listExpiringSchema = {
  query: paginationQuerySchema.extend({ days: z.coerce.number().int().positive().max(365).optional() }),
};

export const createLeadSchema = {
  body: z.object({
    customerId: id.optional(),
    customerName: z.string().max(160).optional(),
    phone: z.string().max(20).optional(),
    divisionId: id.optional(),
    branchId: id.optional(),
    source: z.string().max(40).optional(),
    interested: z.boolean().optional(),
    assignedToUserId: id.optional(),
  }),
};

export const leadStatusSchema = {
  params: z.object({ leadId: id }),
  body: z.object({ status: z.enum(['OPEN', 'CONTACTED', 'CONVERTED', 'LOST']), note: z.string().max(500).optional() }),
};

export const createOrderSchema = {
  body: z.object({
    branchId: id.optional(),
    companyCodeId: id.optional(),
    lines: z
      .array(z.object({ amcPlanId: id, quantity: z.number().int().positive(), unitPrice: money, taxAmount: money.optional() }))
      .min(1),
  }),
};

export const orderIdParam = { params: z.object({ orderId: id }) };

export const orderTransitionSchema = {
  params: z.object({ orderId: id }),
  body: z.object({ toStatus: z.enum(['PLACED', 'CONFIRMED', 'FULFILLED', 'CANCELLED']) }),
};

export const orderPaymentSchema = {
  params: z.object({ orderId: id }),
  body: z.object({
    paymentStatus: z.enum(['PENDING', 'PARTIAL', 'COMPLETED', 'FAILED']),
    paymentMode: z.string().max(40).optional(),
    paymentReference: z.string().max(120).optional(),
  }),
};

export const sellContractSchema = {
  body: z.object({
    customerId: id,
    amcPlanId: id,
    branchId: id.optional(),
    startDate: z.coerce.date().optional(),
    price: money.optional(),
    paymentStatus: z.enum(['PENDING', 'PARTIAL', 'COMPLETED', 'FAILED']).optional(),
    paymentMode: z.string().max(40).optional(),
    paymentReference: z.string().max(120).optional(),
    leadId: id.optional(),
    products: z
      .array(z.object({ productModelId: id.optional(), serialNumber: z.string().max(120).optional(), coverageNote: z.string().max(500).optional() }))
      .optional(),
  }),
};

export const contractIdParam = { params: z.object({ id }) };

export const contractTransitionSchema = {
  params: z.object({ id }),
  body: z.object({ toStatus: z.enum(['EXPIRING', 'EXPIRED', 'RENEWED', 'CANCELLED', 'LAPSED']), note: z.string().max(500).optional() }),
};

export const contractPaymentSchema = {
  params: z.object({ id }),
  body: z.object({
    paymentStatus: z.enum(['PENDING', 'PARTIAL', 'COMPLETED', 'FAILED']),
    paymentMode: z.string().max(40).optional(),
    paymentReference: z.string().max(120).optional(),
  }),
};

export const renewContractSchema = {
  params: z.object({ id }),
  body: z.object({ amcPlanId: id.optional(), startDate: z.coerce.date().optional(), price: money.optional() }).default({}),
};

export const listContractsSchema = {
  query: paginationQuerySchema.extend({
    status: z.enum(['ACTIVE', 'EXPIRING', 'EXPIRED', 'RENEWED', 'LAPSED', 'CANCELLED']).optional(),
    customerId: id.optional(),
    branchId: id.optional(),
  }),
};

export const listLeadsSchema = {
  query: paginationQuerySchema.extend({
    status: z.enum(['OPEN', 'CONTACTED', 'CONVERTED', 'LOST']).optional(),
    branchId: id.optional(),
    customerId: id.optional(),
  }),
};

export const listOrdersSchema = {
  query: paginationQuerySchema.extend({
    status: z.enum(['DRAFT', 'PLACED', 'CONFIRMED', 'FULFILLED', 'CANCELLED']).optional(),
    branchId: id.optional(),
  }),
};
