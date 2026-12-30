import { z } from 'zod';
import { paginationQuerySchema } from '../../lib/pagination.js';

const id = z.string().min(1);
const qtyPos = z.number().int().positive();
const condition = z.enum(['FRESH', 'FAULTY']).optional();
const mode = z.enum(['RGP', 'NRGP', 'NONE']).optional();

export const createLocationSchema = {
  body: z.object({
    code: z.string().min(1).max(40),
    name: z.string().min(1).max(160),
    type: z.enum(['BRANCH_STORE', 'ENGINEER', 'DISTRIBUTOR', 'WAREHOUSE', 'TRANSIT']),
    branchId: id.optional(),
    technicianId: id.optional(),
  }),
};

export const createSparePartSchema = {
  body: z.object({
    partCode: z.string().min(1).max(60),
    name: z.string().min(1).max(200),
    sapCode: z.string().max(60).optional(),
    groupCode: z.string().max(60).optional(),
    companyCodeId: id.optional(),
    uom: z.string().max(10).optional(),
    exFactoryPrice: z.number().nonnegative().optional(),
    salePrice: z.number().nonnegative().optional(),
    hsnCode: z.string().max(20).optional(),
    partCategory: z.string().max(10).optional(),
  }),
};

export const listSparePartsSchema = {
  query: paginationQuerySchema.extend({
    search: z.string().max(120).optional(),
    activeOnly: z.coerce.boolean().optional(),
  }),
};

export const inwardSchema = {
  body: z.object({
    toLocationId: id,
    toBinId: id.optional(),
    sparePartId: id,
    quantity: qtyPos,
    condition,
    mode,
    referenceType: z.string().max(40).optional(),
    referenceId: id.optional(),
    note: z.string().max(500).optional(),
  }),
};

export const transferSchema = {
  body: z.object({
    fromLocationId: id,
    toLocationId: id,
    fromBinId: id.optional(),
    toBinId: id.optional(),
    sparePartId: id,
    quantity: qtyPos,
    condition,
    mode,
    note: z.string().max(500).optional(),
  }),
};

export const adjustSchema = {
  body: z.object({
    locationId: id,
    sparePartId: id,
    quantity: qtyPos,
    direction: z.enum(['INCREASE', 'DECREASE']),
    condition,
    referenceType: z.string().max(40).optional(),
    note: z.string().max(500).optional(),
  }),
};

export const consumePartSchema = {
  params: z.object({ partRequestId: id }),
  body: z.object({ fromLocationId: id, fromBinId: id.optional(), condition }),
};

export const issueToTechnicianSchema = {
  body: z.object({
    fromLocationId: id,
    fromBinId: id.optional(),
    toLocationId: id,
    sparePartId: id,
    quantity: qtyPos,
    condition,
    mode,
    complaintId: id.optional(),
    visitId: id.optional(),
    note: z.string().max(500).optional(),
  }),
};

export const returnFromTechnicianSchema = {
  body: z.object({
    fromLocationId: id,
    toLocationId: id,
    sparePartId: id,
    quantity: qtyPos,
    condition,
    note: z.string().max(500).optional(),
  }),
};

export const defectiveReceiveSchema = {
  body: z.object({
    toLocationId: id,
    fromLocationId: id.optional(),
    sparePartId: id,
    quantity: qtyPos,
    referenceType: z.string().max(40).optional(),
    referenceId: id.optional(),
    note: z.string().max(500).optional(),
  }),
};

export const changeConditionSchema = {
  body: z.object({
    locationId: id,
    sparePartId: id,
    quantity: qtyPos,
    fromCondition: z.enum(['FRESH', 'FAULTY']),
    toCondition: z.enum(['FRESH', 'FAULTY']),
    reasonCodeId: id.optional(),
    note: z.string().max(500).optional(),
  }),
};

export const listLocationsSchema = {
  query: z
    .object({
      type: z.enum(['BRANCH_STORE', 'ENGINEER', 'DISTRIBUTOR', 'WAREHOUSE', 'TRANSIT']).optional(),
      branchId: id.optional(),
    })
    .default({}),
};

export const listReconciliationsSchema = {
  query: paginationQuerySchema.extend({
    status: z.enum(['OPEN', 'COUNTED', 'ADJUSTED', 'CLOSED']).optional(),
    locationId: id.optional(),
  }),
};

export const listPartRequestsSchema = {
  query: paginationQuerySchema.extend({
    status: z.enum(['REQUESTED', 'APPROVED', 'REJECTED', 'ISSUED', 'BACKORDER', 'CONSUMED', 'RETURNED', 'CANCELLED']).optional(),
    complaintId: id.optional(),
  }),
};

export const balancesQuerySchema = {
  query: z.object({ locationId: id.optional(), sparePartId: id.optional() }),
};

export const movementsQuerySchema = {
  query: paginationQuerySchema.extend({
    locationId: id.optional(),
    sparePartId: id.optional(),
    complaintId: id.optional(),
    type: z.string().max(30).optional(),
  }),
};

export const openReconSchema = {
  body: z.object({ locationId: id, note: z.string().max(500).optional() }),
};

export const reconIdParam = { params: z.object({ reconciliationId: id }) };

export const countSchema = {
  params: z.object({ reconciliationId: id }),
  body: z.object({ sparePartId: id, condition, countedQty: z.number().int().nonnegative() }),
};
