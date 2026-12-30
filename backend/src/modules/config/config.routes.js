/**
 * Read-only reference/config routes. Any authenticated user may read these
 * non-sensitive master-data lists to populate pickers and filters. Branch
 * results are scope-filtered inside the service. No write routes live here.
 */
import { Router } from 'express';
import { configController as c } from './config.controller.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { asyncHandler } from '../../lib/asyncHandler.js';

export const configRouter = Router();
configRouter.use(authenticate);

configRouter.get('/branches', asyncHandler(c.branches));
configRouter.get('/service-categories', asyncHandler(c.serviceCategories));
configRouter.get('/complaint-types', asyncHandler(c.complaintTypes));
configRouter.get('/product-models', asyncHandler(c.productModels));
configRouter.get('/sla-policies', asyncHandler(c.slaPolicies));

export default configRouter;
