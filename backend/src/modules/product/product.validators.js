import { z } from 'zod';
import { paginationQuerySchema } from '../../lib/pagination.js';

const money = z.union([z.number(), z.string()]).refine((v) => !Number.isNaN(Number(v)), 'must be numeric');
const pct = z.union([z.number(), z.string()]).refine((v) => !Number.isNaN(Number(v)), 'must be numeric');
const id = z.string().min(1);
const bool = z.union([z.boolean(), z.enum(['true', 'false'])]);

export const productIdParam = { params: z.object({ id }) };

const base = {
  materialCode: z.string().max(60).optional(),
  description: z.string().max(2000).optional(),
  categoryId: id.optional(),
  divisionId: id.optional(),
  brandId: id.optional(),
  companyCodeId: id.optional(),
  sellable: z.boolean().optional(),
  mrp: money.optional(),
  listPrice: money.optional(),
  minSellingPrice: money.optional(),
  maxDiscountPct: pct.optional(),
  offerDiscountType: z.enum(['NONE', 'FIXED', 'PERCENT']).optional(),
  offerDiscountValue: money.optional(),
  gstRatePct: pct.nullable().optional(),
  priceGstInclusive: z.boolean().optional(),
  gstTaxConfigId: id.optional(),
  isActive: z.boolean().optional(),
};

export const createProductSchema = {
  body: z.object({ code: z.string().min(1).max(60), name: z.string().min(1).max(200), ...base }),
};

export const updateProductSchema = {
  params: z.object({ id }),
  body: z.object({ name: z.string().min(1).max(200).optional(), ...base }),
};

export const listProductsSchema = {
  query: paginationQuerySchema.extend({
    search: z.string().optional(),
    categoryId: id.optional(),
    brandId: id.optional(),
    sellableOnly: bool.optional(),
    includeDiscontinued: bool.optional(),
  }),
};

export const linkPartSchema = {
  params: z.object({ id }),
  body: z.object({ sparePartId: id, quantity: z.coerce.number().int().positive().max(9999).optional() }),
};

export const unlinkPartSchema = { params: z.object({ id, bomId: id }) };
