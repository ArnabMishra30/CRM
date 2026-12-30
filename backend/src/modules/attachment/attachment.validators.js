import { z } from 'zod';

const id = z.string().min(1);
const entityType = z.enum(['COMPLAINT', 'VISIT', 'JOB_REPORT', 'QUOTATION', 'SALE']);
const category = z.enum(['PHOTO', 'SIGNATURE', 'JOB_SHEET', 'INVOICE_IMAGE', 'FOC_IMAGE', 'REPLACEMENT_VIDEO', 'CERTIFICATE', 'OTHER']);

// Multipart text fields arrive as strings; coerce where needed.
const boolish = z
  .enum(['true', 'false', '1', '0'])
  .transform((v) => v === 'true' || v === '1');

export const uploadSchema = {
  body: z.object({
    entityType,
    entityId: id,
    category: category.optional(),
    asProof: boolish.optional(),
    latitude: z.coerce.number().min(-90).max(90).optional(),
    longitude: z.coerce.number().min(-180).max(180).optional(),
    capturedAt: z.coerce.date().optional(),
  }),
};

export const listAttachmentsSchema = {
  query: z.object({ entityType, entityId: id }),
};

export const attachmentIdParam = { params: z.object({ id }) };

export const contentSchema = {
  params: z.object({ id }),
  query: z.object({ download: z.enum(['0', '1']).optional() }),
};
