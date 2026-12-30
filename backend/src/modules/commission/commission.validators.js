import { z } from 'zod';
import { paginationQuerySchema } from '../../lib/pagination.js';

const money = z.union([z.number(), z.string()]).refine((v) => !Number.isNaN(Number(v)), 'must be numeric');
const id = z.string().min(1);

export const ruleIdParam = { params: z.object({ id }) };
export const entryIdParam = { params: z.object({ id }) };

const ruleBody = z.object({
  name: z.string().min(2).max(120),
  ruleType: z.enum(['SALE', 'SERVICE', 'AMC', 'FEEDBACK']).optional(),
  basis: z.enum(['FIXED_PER_ITEM', 'PERCENT_OF_SELLING', 'PERCENT_OF_NET']),
  rate: money,
  minAmount: money.optional(),
  maxAmount: money.optional(),
  itemKind: z.enum(['PRODUCT', 'SPARE_PART']).optional(),
  productModelId: id.optional(),
  sparePartId: id.optional(),
  categoryId: id.optional(),
  technicianId: id.optional(),
  amcPlanId: id.optional(),
  isRenewal: z.boolean().optional(),
  minRating: z.coerce.number().int().min(1).max(5).optional(),
  effectiveFrom: z.coerce.date().optional(),
  effectiveTo: z.coerce.date().optional(),
});

export const createRuleSchema = { body: ruleBody };

export const createEarningSchema = {
  body: z.object({
    technicianId: id,
    category: z.enum(['PERFORMANCE_BONUS', 'SPECIAL_BONUS', 'OTHER_EARNINGS']),
    amount: money,
    reason: z.string().max(400).optional(),
    earnedAt: z.coerce.date().optional(),
  }),
};

export const earningsViewSchema = {
  query: z.object({
    technicianId: id.optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
  }),
};

export const updateRuleSchema = {
  params: z.object({ id }),
  body: ruleBody.partial().omit({ name: true }).extend({ effectiveTo: z.coerce.date().nullable().optional() }),
};

export const listRulesSchema = {
  query: paginationQuerySchema.extend({
    activeOnly: z.union([z.boolean(), z.enum(['true', 'false'])]).optional(),
    basis: z.enum(['FIXED_PER_ITEM', 'PERCENT_OF_SELLING', 'PERCENT_OF_NET']).optional(),
    technicianId: id.optional(),
    search: z.string().optional(),
  }),
};

const earningCategory = z.enum([
  'SERVICE_COMMISSION', 'PRODUCT_COMMISSION', 'SPARE_PARTS_COMMISSION', 'AMC_COMMISSION',
  'MONTHLY_INCENTIVE', 'PERFORMANCE_BONUS', 'CUSTOMER_FEEDBACK_INCENTIVE', 'SPECIAL_BONUS', 'OTHER_EARNINGS',
]);

export const listEntriesSchema = {
  query: paginationQuerySchema.extend({
    status: z.enum(['PENDING', 'ELIGIBLE', 'APPROVED', 'PAID', 'REVERSED', 'HELD']).optional(),
    technicianId: id.optional(),
    saleId: id.optional(),
    category: earningCategory.optional(),
    ruleType: z.enum(['SALE', 'SERVICE', 'AMC', 'FEEDBACK']).optional(),
    complaintId: id.optional(),
    amcContractId: id.optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
  }),
};

export const summarySchema = { query: z.object({ technicianId: id.optional() }) };
export const paySchema = { params: z.object({ id }), body: z.object({ reference: z.string().max(120).optional() }) };
export const holdSchema = { params: z.object({ id }), body: z.object({ note: z.string().max(400).optional() }) };
