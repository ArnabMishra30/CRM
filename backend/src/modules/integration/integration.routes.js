/**
 * Integration administration routes (admin-facing). Permission: rbac:manage.
 *   GET  /integrations                  provider status + outbox health
 *   POST /integrations/outbox/:id/retry re-queue a FAILED outbox event
 * No secret values are ever returned.
 */
import { Router } from 'express';
import { z } from 'zod';
import { integrationController as c } from './integration.controller.js';
import { validate } from '../../middlewares/validate.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { requirePermission } from '../../middlewares/authorize.js';
import { asyncHandler } from '../../lib/asyncHandler.js';

export const integrationRouter = Router();
integrationRouter.use(authenticate);

integrationRouter.get('/', requirePermission('rbac:manage'), asyncHandler(c.status));
integrationRouter.post(
  '/outbox/:id/retry',
  requirePermission('rbac:manage'),
  validate({ params: z.object({ id: z.string().min(1) }) }),
  asyncHandler(c.retryOutbox),
);

export default integrationRouter;
