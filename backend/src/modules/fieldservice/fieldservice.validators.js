import { z } from 'zod';

const id = z.string().min(1);
const lat = z.coerce.number().min(-90).max(90);
const lng = z.coerce.number().min(-180).max(180);
const accuracy = z.coerce.number().min(0).max(100000).optional();

export const complaintIdParam = { params: z.object({ id }) };
export const visitIdParam = { params: z.object({ visitId: id }) };

export const trackingSchema = { query: z.object({ branchId: id.optional() }) };

export const locationSchema = {
  params: z.object({ visitId: id }),
  body: z.object({
    latitude: lat,
    longitude: lng,
    accuracy,
    source: z.enum(['WATCH', 'REACHED', 'MANUAL']).optional(),
  }),
};

export const reachOverrideSchema = {
  params: z.object({ visitId: id }),
  body: z.object({ reason: z.string().min(1, 'Please enter a reason for the override').max(500) }),
};

export const approveWorkSchema = {
  params: z.object({ id }),
  body: z.object({ note: z.string().max(1000).optional() }).default({}),
};

export const rejectWorkSchema = {
  params: z.object({ id }),
  body: z.object({ reason: z.string().min(1, 'Please enter a reason to send the work back').max(1000) }),
};

export const setPaymentSchema = {
  params: z.object({ id }),
  body: z.object({
    amount: z.coerce.number().min(0).max(99999999).optional(),
    method: z.string().max(40).optional(),
    reference: z.string().max(120).optional(),
  }),
};

export const confirmPaymentSchema = {
  params: z.object({ id }),
  body: z.object({ method: z.string().max(40).optional(), reference: z.string().max(120).optional() }).default({}),
};

export const failPaymentSchema = {
  params: z.object({ id }),
  body: z.object({ reason: z.string().max(500).optional() }).default({}),
};

// ---- Public (unauthenticated) feedback -------------------------------------
export const feedbackTokenParam = { params: z.object({ token: z.string().min(10).max(200) }) };

export const feedbackSubmitSchema = {
  params: z.object({ token: z.string().min(10).max(200) }),
  body: z.object({
    rating: z.coerce.number({ invalid_type_error: 'Please choose a star rating' }).int().min(1, 'Please choose a star rating from 1 to 5').max(5, 'Please choose a star rating from 1 to 5'),
    experience: z.string().max(60).optional(),
    comment: z.string().max(2000).optional(),
  }),
};
