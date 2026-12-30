import { z } from 'zod';
import { paginationQuerySchema } from '../../lib/pagination.js';

const phone = z.string().min(5).max(20);

export const idParam = { params: z.object({ id: z.string().min(1) }) };

export const createCustomerSchema = {
  body: z.object({
    fullName: z.string().min(1).max(160),
    primaryPhone: phone,
    altPhone: phone.optional(),
    email: z.string().email().optional(),
    source: z.enum(['STAFF', 'DEALER', 'WHATSAPP', 'IVR', 'IMPORT', 'OTHER']).optional(),
    status: z.enum(['ACTIVE', 'PROVISIONAL', 'INACTIVE']).optional(),
    dealerId: z.string().optional(),
    notes: z.string().max(2000).optional(),
  }),
};

export const updateCustomerSchema = {
  params: z.object({ id: z.string().min(1) }),
  body: z
    .object({
      fullName: z.string().min(1).max(160).optional(),
      primaryPhone: phone.optional(),
      altPhone: phone.nullable().optional(),
      email: z.string().email().nullable().optional(),
      status: z.enum(['ACTIVE', 'PROVISIONAL', 'INACTIVE']).optional(),
      notes: z.string().max(2000).nullable().optional(),
    })
    .refine((v) => Object.keys(v).length > 0, { message: 'At least one field is required' }),
};

export const listCustomerSchema = {
  query: paginationQuerySchema.extend({
    status: z.enum(['ACTIVE', 'PROVISIONAL', 'MERGED', 'INACTIVE']).optional(),
    search: z.string().max(120).optional(),
  }),
};

export const duplicatesSchema = {
  query: z.object({ phone: phone }),
};

export const addressSchema = {
  params: z.object({ id: z.string().min(1) }),
  body: z.object({
    label: z.string().max(60).optional(),
    line1: z.string().min(1).max(200),
    line2: z.string().max(200).optional(),
    city: z.string().max(80).optional(),
    state: z.string().max(80).optional(),
    pincode: z.string().max(12).optional(),
    country: z.string().max(80).optional(),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    isPrimary: z.boolean().optional(),
    isServiceLocation: z.boolean().optional(),
  }),
};

export const contactSchema = {
  params: z.object({ id: z.string().min(1) }),
  body: z.object({
    name: z.string().max(120).optional(),
    phone: phone.optional(),
    email: z.string().email().optional(),
    relation: z.string().max(60).optional(),
    isPrimary: z.boolean().optional(),
  }),
};

export const productSchema = {
  params: z.object({ id: z.string().min(1) }),
  body: z.object({
    productModelId: z.string().min(1),
    serialNumber: z.string().max(120).optional(),
    purchaseDate: z.coerce.date().optional(),
    soldByDealerId: z.string().optional(),
    warrantyRegNo: z.string().max(80).optional(),
    warrantyStart: z.coerce.date().optional(),
    warrantyEnd: z.coerce.date().optional(),
    invoiceReference: z.string().max(120).optional(),
    notes: z.string().max(1000).optional(),
  }),
};

export const mergeSchema = {
  body: z.object({
    survivingCustomerId: z.string().min(1),
    mergedCustomerId: z.string().min(1),
    reasonCodeId: z.string().optional(),
    note: z.string().max(1000).optional(),
  }),
};
