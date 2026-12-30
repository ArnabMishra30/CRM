import { z } from 'zod';
import { paginationQuerySchema } from '../../lib/pagination.js';

const id = z.string().min(1);
const condition = z.enum(['FRESH', 'FAULTY']).optional();

export const createChallanSchema = {
  body: z.object({
    type: z.enum(['DEFECTIVE_OUT', 'ISSUE', 'TRANSFER', 'RETURN']),
    mode: z.enum(['RGP', 'NRGP', 'NONE']).optional(),
    fromLocationId: id,
    toLocationId: id,
    courierName: z.string().max(120).optional(),
    lrNo: z.string().max(60).optional(),
    transporter: z.string().max(120).optional(),
    lines: z
      .array(
        z.object({
          sparePartId: id,
          quantity: z.number().int().positive(),
          condition,
          note: z.string().max(300).optional(),
        }),
      )
      .min(1),
  }),
};

export const challanIdParam = { params: z.object({ id }) };

export const listChallansSchema = {
  query: paginationQuerySchema.extend({
    status: z.enum(['DRAFT', 'PENDING_DISPATCH', 'DISPATCHED', 'RECEIVED', 'SETTLED']).optional(),
    type: z.enum(['DEFECTIVE_OUT', 'ISSUE', 'TRANSFER', 'RETURN']).optional(),
    mode: z.enum(['RGP', 'NRGP', 'NONE']).optional(),
    fromLocationId: id.optional(),
  }),
};
