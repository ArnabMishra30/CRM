import { z } from 'zod';

const id = z.string().min(1);
const rate = z.coerce.number().min(0).max(100); // percentage, e.g. 9 for 9%
const money = z.coerce.number().nonnegative();
const warrantyStatus = z.enum(['IN', 'OUT', 'UNKNOWN']);

// --- Billing entities --------------------------------------------------------
const billingEntityFields = {
  legalName: z.string().max(200).nullable().optional(),
  gstin: z.string().max(20).nullable().optional(),
  pan: z.string().max(20).nullable().optional(),
  address: z.string().max(500).nullable().optional(),
  state: z.string().max(100).nullable().optional(),
  stateCode: z.string().max(10).nullable().optional(),
  phone: z.string().max(40).nullable().optional(),
  email: z.string().max(160).nullable().optional(),
  invoicePrefix: z.string().max(20).nullable().optional(),
  declaration: z.string().max(1000).nullable().optional(),
  logoUrl: z.string().max(1000).nullable().optional(),
  isDefault: z.boolean().optional(),
  isActive: z.boolean().optional(),
};
export const createBillingEntitySchema = {
  body: z.object({ name: z.string().min(1).max(200), ...billingEntityFields }),
};
export const updateBillingEntitySchema = {
  params: z.object({ id }),
  body: z
    .object({ name: z.string().min(1).max(200).optional(), ...billingEntityFields })
    .refine((v) => Object.keys(v).length > 0, { message: 'At least one field is required' }),
};

// --- GST configs -------------------------------------------------------------
export const createGstConfigSchema = {
  body: z.object({
    name: z.string().min(1).max(160),
    hsnCode: z.string().max(20).optional(),
    cgstRate: rate,
    sgstRate: rate,
    igstRate: rate,
    effectiveFrom: z.coerce.date(),
    effectiveTo: z.coerce.date().optional(),
    isActive: z.boolean().optional(),
  }),
};
export const updateGstConfigSchema = {
  params: z.object({ id }),
  body: z
    .object({
      name: z.string().min(1).max(160).optional(),
      hsnCode: z.string().max(20).nullable().optional(),
      cgstRate: rate.optional(),
      sgstRate: rate.optional(),
      igstRate: rate.optional(),
      effectiveFrom: z.coerce.date().optional(),
      effectiveTo: z.coerce.date().nullable().optional(),
      isActive: z.boolean().optional(),
    })
    .refine((v) => Object.keys(v).length > 0, { message: 'At least one field is required' }),
};

// --- Payout matrix -----------------------------------------------------------
export const createMatrixSchema = {
  body: z.object({
    name: z.string().min(1).max(160),
    effectiveFrom: z.coerce.date(),
    effectiveTo: z.coerce.date().optional(),
  }),
};
export const matrixIdParam = { params: z.object({ id }) };
export const updateMatrixSchema = {
  params: z.object({ id }),
  body: z
    .object({
      name: z.string().min(1).max(160).optional(),
      effectiveFrom: z.coerce.date().optional(),
      effectiveTo: z.coerce.date().nullable().optional(),
    })
    .refine((v) => Object.keys(v).length > 0, { message: 'At least one field is required' }),
};

const ruleBody = z.object({
  complaintTypeId: id.optional(),
  warrantyStatus,
  productCategoryId: id.optional(),
  companyCodeId: id.optional(),
  locationId: id.optional(),
  payoutAmount: money,
  currency: z.string().length(3).optional(),
  note: z.string().max(500).optional(),
});
export const addRuleSchema = { params: z.object({ id }), body: ruleBody };
export const ruleIdParam = { params: z.object({ ruleId: id }) };
export const updateRuleSchema = {
  params: z.object({ ruleId: id }),
  body: ruleBody.partial().refine((v) => Object.keys(v).length > 0, { message: 'At least one field is required' }),
};
