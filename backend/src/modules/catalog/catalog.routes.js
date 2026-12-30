/**
 * Catalogue routes — the technician-facing price list. Read-only; gated by
 * sales:read (the same permission that lets a technician sell). Record scope is
 * not applicable: product/part masters are global reference data.
 */
import { Router } from 'express';
import { z } from 'zod';
import { catalogController as c } from './catalog.controller.js';
import { validate } from '../../middlewares/validate.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { requirePermission } from '../../middlewares/authorize.js';
import { asyncHandler } from '../../lib/asyncHandler.js';

export const catalogRouter = Router();
catalogRouter.use(authenticate);

const listSchema = {
  query: z.object({
    search: z.string().max(120).optional(),
    kind: z.enum(['PRODUCT', 'SPARE_PART']).optional(),
  }),
};

catalogRouter.get('/', requirePermission('sales:read'), validate(listSchema), asyncHandler(c.list));

export default catalogRouter;
