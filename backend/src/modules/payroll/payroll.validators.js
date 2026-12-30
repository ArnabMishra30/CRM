import { z } from 'zod';
import { paginationQuerySchema } from '../../lib/pagination.js';

const money = z.union([z.number(), z.string()]).refine((v) => !Number.isNaN(Number(v)), 'must be numeric');
const id = z.string().min(1);
const basis = z.enum(['FIXED_PER_ITEM', 'PERCENT_OF_SELLING', 'PERCENT_OF_NET']);
const year = z.coerce.number().int().min(2000).max(2100);
const month = z.coerce.number().int().min(1).max(12);

export const idParam = { params: z.object({ id }) };

// Salary
export const setSalarySchema = {
  body: z.object({
    technicianId: id,
    monthlyAmount: money,
    effectiveFrom: z.coerce.date().optional(),
    note: z.string().max(400).optional(),
  }),
};
export const salaryHistorySchema = { params: z.object({ technicianId: id }) };

// Advances
export const createAdvanceSchema = {
  body: z.object({
    technicianId: id,
    amount: money,
    perPeriodAmount: money.optional(),
    reason: z.string().max(400).optional(),
    advancedAt: z.coerce.date().optional(),
  }),
};
export const listAdvancesSchema = {
  query: paginationQuerySchema.extend({
    technicianId: id.optional(),
    status: z.enum(['OUTSTANDING', 'CLEARED', 'CANCELLED']).optional(),
  }),
};

// Deductions
export const createDeductionSchema = {
  body: z.object({
    technicianId: id,
    category: z.string().min(2).max(40),
    amount: money,
    reason: z.string().max(400).optional(),
    advanceId: id.optional(),
    periodYear: year.optional(),
    periodMonth: month.optional(),
  }),
};
export const listDeductionsSchema = {
  query: paginationQuerySchema.extend({
    technicianId: id.optional(),
    status: z.enum(['PENDING', 'APPLIED', 'CANCELLED']).optional(),
  }),
};

// Incentive targets
export const createTargetSchema = {
  body: z.object({
    name: z.string().min(2).max(120),
    technicianId: id.optional(),
    targetAmount: money,
    basis,
    rate: money,
    eligibleCategories: z.array(z.string()).optional(),
    effectiveFrom: z.coerce.date().optional(),
    effectiveTo: z.coerce.date().optional(),
  }),
};
export const listTargetsSchema = {
  query: paginationQuerySchema.extend({
    activeOnly: z.union([z.boolean(), z.enum(['true', 'false'])]).optional(),
    technicianId: id.optional(),
  }),
};
export const runIncentivesSchema = { body: z.object({ year, month }) };

// Statements
export const generateSchema = { body: z.object({ year, month }) };
export const listStatementsSchema = {
  query: paginationQuerySchema.extend({
    technicianId: id.optional(),
    status: z.enum(['DRAFT', 'APPROVED', 'PAID', 'LOCKED']).optional(),
    year: year.optional(),
    month: month.optional(),
  }),
};
export const paySchema = { params: z.object({ id }), body: z.object({ reference: z.string().max(120).optional() }) };
export const reopenSchema = { params: z.object({ id }), body: z.object({ reason: z.string().max(400).optional() }) };
