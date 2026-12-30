import { z } from 'zod';
import { paginationQuerySchema } from '../../lib/pagination.js';

const id = z.string().min(1);

export const createPoSchema = {
  body: z.object({
    type: z.enum(['MSL', 'REORDER', 'MANUAL']).optional(),
    branchId: id.optional(),
    locationId: id,
    paymentTerm: z.string().max(120).optional(),
    poDate: z.string().datetime().optional(),
    lines: z
      .array(z.object({ sparePartId: id, quantity: z.number().int().positive(), note: z.string().max(300).optional() }))
      .min(1),
  }),
};

export const poIdParam = { params: z.object({ id }) };

export const cancelPoSchema = {
  params: z.object({ id }),
  body: z.object({ reason: z.string().max(300).optional() }).default({}),
};

export const receivePoSchema = {
  params: z.object({ id }),
  body: z.object({
    lines: z
      .array(z.object({ sparePartId: id, quantity: z.number().int().positive(), condition: z.enum(['FRESH', 'FAULTY']).optional() }))
      .min(1),
  }),
};

export const listPoSchema = {
  query: paginationQuerySchema.extend({
    status: z.enum(['DRAFT', 'SUBMITTED', 'APPROVED', 'RECEIVED', 'CANCELLED']).optional(),
    type: z.enum(['MSL', 'REORDER', 'MANUAL']).optional(),
    branchId: id.optional(),
  }),
};
