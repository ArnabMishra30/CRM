import { z } from 'zod';
import { paginationQuerySchema } from '../../lib/pagination.js';

const id = z.string().min(1);

export const createTechnicianSchema = {
  body: z.object({
    userId: id,
    code: z.string().max(40).optional(),
    branchId: id.optional(),
    status: z.enum(['ACTIVE', 'INACTIVE', 'LOCKED', 'PENDING']).optional(),
  }),
};

export const technicianIdParam = { params: z.object({ id }) };

export const updateTechnicianSchema = {
  params: z.object({ id }),
  body: z
    .object({
      code: z.string().max(40).optional(),
      branchId: id.optional(),
      status: z.enum(['ACTIVE', 'INACTIVE', 'LOCKED', 'PENDING']).optional(),
      standing: z.enum(['GOOD', 'WATCH', 'BLOCKED']).optional(),
    })
    .refine((o) => Object.keys(o).length > 0, { message: 'At least one field required' }),
};

export const listTechniciansSchema = {
  query: paginationQuerySchema.extend({
    standing: z.enum(['GOOD', 'WATCH', 'BLOCKED']).optional(),
    branchId: id.optional(),
  }),
};

export const createSkillSchema = {
  body: z.object({ code: z.string().min(1).max(40), name: z.string().min(1).max(120) }),
};

export const assignSkillSchema = {
  params: z.object({ id }),
  body: z.object({ skillId: id, level: z.enum(['TRAINEE', 'STANDARD', 'EXPERT']).optional() }),
};

export const removeSkillSchema = {
  params: z.object({ id, skillId: id }),
};

export const markAttendanceSchema = {
  params: z.object({ id }),
  body: z.object({
    date: z.coerce.date(),
    status: z.enum(['PRESENT', 'ABSENT', 'LEAVE', 'HALF_DAY']),
    checkInAt: z.coerce.date().optional(),
    checkOutAt: z.coerce.date().optional(),
    note: z.string().max(500).optional(),
  }),
};

export const listAttendanceSchema = {
  params: z.object({ id }),
  query: z.object({ from: z.coerce.date().optional(), to: z.coerce.date().optional() }).default({}),
};

export const listSignalsSchema = {
  params: z.object({ id }),
  query: paginationQuerySchema.extend({
    type: z.enum(['DELAY', 'REJECT', 'REOPEN', 'BEHAVIOR_COMPLAINT', 'QUALITY']).optional(),
  }),
};

export const recordSignalSchema = {
  params: z.object({ id }),
  body: z.object({
    type: z.enum(['DELAY', 'REJECT', 'REOPEN', 'BEHAVIOR_COMPLAINT', 'QUALITY']),
    weight: z.number().int().positive().optional(),
    complaintId: id.optional(),
    note: z.string().max(500).optional(),
  }),
};
