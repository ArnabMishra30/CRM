import { z } from 'zod';
import { paginationQuerySchema } from '../../lib/pagination.js';

const id = z.string().min(1);
const gps = {
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
};

export const idParam = { params: z.object({ id }) };

export const createComplaintSchema = {
  body: z.object({
    customerId: id,
    customerProductId: id.optional(),
    serviceAddressId: id.optional(),
    branchId: id,
    dealerId: id.optional(),
    serviceCategoryId: id.optional(),
    complaintTypeId: id.optional(),
    priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional(),
    source: z.enum(['STAFF', 'DEALER', 'WHATSAPP', 'IVR', 'PHONE', 'OTHER']).optional(),
    channelReference: z.string().max(120).optional(),
    defectReported: z.string().max(2000).optional(),
    amcContractId: id.optional(),
    isChargeable: z.boolean().optional(),
  }),
};

export const listComplaintSchema = {
  query: paginationQuerySchema.extend({
    status: z.string().optional(),
    priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional(),
    branchId: id.optional(),
    customerId: id.optional(),
    breached: z.coerce.boolean().optional(),
    search: z.string().max(120).optional(),
  }),
};

export const validateComplaintSchema = {
  params: z.object({ id }),
  body: z.object({
    priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional(),
    complaintTypeId: id.optional(),
    serviceCategoryId: id.optional(),
    isChargeable: z.boolean().optional(),
    note: z.string().max(1000).optional(),
  }).default({}),
};

export const reasonNoteSchema = {
  params: z.object({ id }),
  body: z.object({ reasonCodeId: id.optional(), note: z.string().max(1000).optional() }).default({}),
};

export const closeSchema = {
  params: z.object({ id }),
  body: z.object({ note: z.string().max(1000).optional() }).default({}),
};

export const assignSchema = {
  params: z.object({ id }),
  body: z.object({
    technicianId: id,
    slaDueAt: z.coerce.date().optional(),
    // Service / labour charge set at assignment; flows onto the bill later.
    serviceCharge: z.coerce.number().nonnegative().nullable().optional(),
    serviceChargeGstPct: z.coerce.number().min(0).max(100).nullable().optional(),
    serviceChargeGstInclusive: z.coerce.boolean().optional(),
  }),
};

export const reassignSchema = {
  params: z.object({ id }),
  body: z.object({ technicianId: id, reasonCodeId: id.optional(), note: z.string().max(1000).optional() }),
};

export const respondSchema = {
  params: z.object({ id }),
  body: z.object({
    decision: z.enum(['ACCEPT', 'REJECT']),
    rejectReasonId: id.optional(),
    rejectNote: z.string().max(1000).optional(),
  }),
};

export const scheduleVisitSchema = {
  params: z.object({ id }),
  body: z.object({ scheduledAt: z.coerce.date().optional(), technicianId: id.optional() }).default({}),
};

export const visitIdParam = { params: z.object({ visitId: id }) };

export const checkInSchema = {
  params: z.object({ visitId: id }),
  body: z.object({ ...gps, accuracy: z.number().min(0).optional() }).default({}),
};

export const checkOutSchema = {
  params: z.object({ visitId: id }),
  body: z.object({ ...gps, workNotes: z.string().max(2000).optional() }).default({}),
};

// Field-service finer transitions (reached / start work / complete work).
export const reachedSchema = {
  params: z.object({ visitId: id }),
  body: z.object({ ...gps, accuracy: z.number().min(0).optional() }).default({}),
};
export const startWorkSchema = {
  params: z.object({ visitId: id }),
  body: z.object({ ...gps, workNotes: z.string().max(2000).optional() }).default({}),
};
export const completeWorkSchema = {
  params: z.object({ visitId: id }),
  body: z.object({ ...gps, workNotes: z.string().max(2000).optional() }).default({}),
};

export const abortVisitSchema = {
  params: z.object({ visitId: id }),
  body: z.object({ abortReasonId: id.optional(), note: z.string().max(1000).optional() }).default({}),
};

export const addProofSchema = {
  params: z.object({ visitId: id }),
  body: z.object({
    proofType: z.enum(['OTP', 'PHOTO', 'SIGNATURE', 'GPS', 'OTHER']),
    attachmentId: id.optional(),
    isPrimary: z.boolean().optional(),
    ...gps,
    note: z.string().max(500).optional(),
  }),
};

export const otpGenerateSchema = {
  params: z.object({ visitId: id }),
  body: z.object({ purpose: z.string().max(40).optional(), phone: z.string().min(5).max(20) }),
};

export const otpResendSchema = {
  params: z.object({ visitId: id }),
  body: z.object({ purpose: z.string().max(40).optional(), phone: z.string().min(5).max(20).optional() }).default({}),
};

export const otpVerifySchema = {
  params: z.object({ visitId: id }),
  body: z.object({ purpose: z.string().max(40).optional(), code: z.string().min(4).max(10) }),
};

export const draftReportSchema = {
  params: z.object({ id }),
  body: z.object({
    visitId: id.optional(),
    technicianId: id.optional(),
    findings: z.string().max(4000).optional(),
    solution: z.string().max(4000).optional(),
    workDone: z.string().max(4000).optional(),
  }),
};

export const reportIdParam = { params: z.object({ reportId: id }) };

export const rejectReportSchema = {
  params: z.object({ reportId: id }),
  body: z.object({ rejectionReasonId: id.optional(), rejectionNote: z.string().max(1000).optional() }).default({}),
};

export const verifyReportSchema = {
  params: z.object({ reportId: id }),
  body: z.object({ note: z.string().max(1000).optional() }).default({}),
};

export const partRequestSchema = {
  params: z.object({ id }),
  body: z.object({
    sparePartId: id,
    quantity: z.number().int().positive().default(1),
    isChargeable: z.boolean().optional(),
    visitId: id.optional(),
    alternateOfPartId: id.optional(),
  }),
};

export const partIdParam = { params: z.object({ partRequestId: id }) };

export const rejectPartSchema = {
  params: z.object({ partRequestId: id }),
  body: z.object({ rejectionReasonId: id.optional() }).default({}),
};

export const raiseEscalationSchema = {
  params: z.object({ id }),
  body: z.object({
    escalationReasonId: id.optional(),
    type: z.string().max(40).optional(),
    remark: z.string().max(1000).optional(),
    expectedClosureAt: z.coerce.date().optional(),
    source: z.string().max(40).optional(),
  }).default({}),
};

export const escalationTransitionSchema = {
  params: z.object({ escalationId: id }),
  body: z.object({ toStatus: z.enum(['IN_PROGRESS', 'RESOLVED', 'CLOSED']), note: z.string().max(1000).optional() }),
};
