import { z } from 'zod';
import { paginationQuerySchema } from '../../lib/pagination.js';

const id = z.string().min(1);
const money = z.number().nonnegative();

export const createEmployeeSchema = {
  body: z.object({
    employeeCode: z.string().max(40).optional(),
    userId: id.optional(),
    fullName: z.string().min(1).max(160),
    branchId: id.optional(),
    designation: z.string().max(120).optional(),
    department: z.string().max(120).optional(),
    dateOfJoining: z.coerce.date().optional(),
    status: z.enum(['ACTIVE', 'TRANSFERRED', 'INACTIVE']).optional(),
  }),
};

export const employeeIdParam = { params: z.object({ id }) };

export const updateEmployeeSchema = {
  params: z.object({ id }),
  body: z
    .object({
      fullName: z.string().min(1).max(160).optional(),
      branchId: id.optional(),
      designation: z.string().max(120).optional(),
      department: z.string().max(120).optional(),
      dateOfExit: z.coerce.date().optional(),
      status: z.enum(['ACTIVE', 'TRANSFERRED', 'INACTIVE']).optional(),
    })
    .refine((o) => Object.keys(o).length > 0, { message: 'At least one field required' }),
};

export const listEmployeesSchema = {
  query: paginationQuerySchema.extend({
    status: z.enum(['ACTIVE', 'TRANSFERRED', 'INACTIVE']).optional(),
    branchId: id.optional(),
  }),
};

export const createLeaveTypeSchema = {
  body: z.object({ code: z.string().min(1).max(40), name: z.string().min(1).max(120), isPaid: z.boolean().optional() }),
};

export const applyLeaveSchema = {
  params: z.object({ id }),
  body: z.object({
    leaveTypeId: id,
    fromDate: z.coerce.date(),
    toDate: z.coerce.date(),
    reason: z.string().max(500).optional(),
  }),
};

export const leaveIdParam = { params: z.object({ leaveRequestId: id }) };

export const decideLeaveSchema = {
  params: z.object({ leaveRequestId: id }),
  body: z.object({ decision: z.enum(['APPROVE', 'REJECT']) }),
};

export const createSalarySchema = {
  params: z.object({ id }),
  body: z.object({
    effectiveFrom: z.coerce.date(),
    effectiveTo: z.coerce.date().optional(),
    components: z.record(z.string(), z.unknown()),
  }),
};

export const createPayslipSchema = {
  body: z.object({
    employeeId: id,
    year: z.number().int().min(2000).max(2100),
    month: z.number().int().min(1).max(12),
    grossAmount: money,
    deductionAmount: money.optional(),
    details: z.record(z.string(), z.unknown()).optional(),
  }),
};

export const listPayslipsSchema = {
  query: z.object({
    employeeId: id.optional(),
    year: z.coerce.number().int().optional(),
    month: z.coerce.number().int().min(1).max(12).optional(),
  }).default({}),
};
