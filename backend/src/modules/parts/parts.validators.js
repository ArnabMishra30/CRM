import { z } from 'zod';
import { paginationQuerySchema } from '../../lib/pagination.js';

const id = z.string().min(1);

export const partIdParam = { params: z.object({ id }) };

export const updatePartSchema = {
  params: z.object({ id }),
  body: z.object({
    name: z.string().min(1).max(200).optional(),
    sapCode: z.string().max(60).optional(),
    groupCode: z.string().max(60).optional(),
    uom: z.string().max(10).optional(),
    exFactoryPrice: z.number().nonnegative().optional(),
    salePrice: z.number().nonnegative().optional(),
    offerDiscountType: z.enum(['NONE', 'FIXED', 'PERCENT']).optional(),
    offerDiscountValue: z.number().nonnegative().optional(),
    gstRatePct: z.number().min(0).max(100).nullable().optional(),
    priceGstInclusive: z.boolean().optional(),
    hsnCode: z.string().max(20).optional(),
    partCategory: z.string().max(10).optional(),
    isActive: z.boolean().optional(),
  }),
};

export const discontinuePartSchema = {
  params: z.object({ id }),
  body: z.object({ note: z.string().max(300).optional() }).default({}),
};

export const createModelSchema = {
  body: z.object({
    code: z.string().min(1).max(60),
    name: z.string().min(1).max(200),
    materialCode: z.string().max(60).optional(),
    categoryId: id.optional(),
    divisionId: id.optional(),
    brandId: id.optional(),
    companyCodeId: id.optional(),
    freeInstall: z.boolean().optional(),
  }),
};

export const modelIdParam = { params: z.object({ id }) };

export const updateModelSchema = {
  params: z.object({ id }),
  body: z.object({
    name: z.string().min(1).max(200).optional(),
    materialCode: z.string().max(60).optional(),
    categoryId: id.optional(),
    divisionId: id.optional(),
    brandId: id.optional(),
    freeInstall: z.boolean().optional(),
    isActive: z.boolean().optional(),
  }),
};

export const listModelsSchema = {
  query: paginationQuerySchema.extend({
    search: z.string().max(120).optional(),
    activeOnly: z.coerce.boolean().optional(),
    categoryId: id.optional(),
    brandId: id.optional(),
  }),
};

export const addBomSchema = {
  params: z.object({ id }),
  body: z.object({ sparePartId: id, quantity: z.number().int().positive().optional() }),
};

export const bomIdParam = { params: z.object({ bomId: id }) };

export const addAlternateSchema = {
  params: z.object({ id }),
  body: z.object({ alternatePartId: id, note: z.string().max(300).optional() }),
};

export const alternateIdParam = { params: z.object({ altId: id }) };

export const addEcatalogueSchema = {
  params: z.object({ id }),
  body: z.object({ title: z.string().min(1).max(200), attachmentId: id.optional(), version: z.string().max(40).optional() }),
};

export const catalogueSchema = {
  query: paginationQuerySchema.extend({
    search: z.string().max(120).optional(),
    includeDiscontinued: z.coerce.boolean().optional(),
  }),
};
