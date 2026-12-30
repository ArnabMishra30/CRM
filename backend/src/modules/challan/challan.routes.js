/**
 * Challan (gate pass) routes. Permissions:
 *   inventory:read    list / detail / outstanding RGP
 *   inventory:write   create / dispatch / receive / settle (moves stock)
 * Record-level scope is by the source location's branch, enforced in the service.
 */
import { Router } from 'express';
import { challanController as c } from './challan.controller.js';
import * as v from './challan.validators.js';
import { validate } from '../../middlewares/validate.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { requirePermission } from '../../middlewares/authorize.js';
import { asyncHandler } from '../../lib/asyncHandler.js';

export const challanRouter = Router();
challanRouter.use(authenticate);
const P = requirePermission;

// Literal routes before :id
challanRouter.get('/', P('inventory:read'), validate(v.listChallansSchema), asyncHandler(c.list));
challanRouter.get('/outstanding-rgp', P('inventory:read'), asyncHandler(c.outstandingRgp));
challanRouter.post('/', P('inventory:write'), validate(v.createChallanSchema), asyncHandler(c.create));

challanRouter.get('/:id', P('inventory:read'), validate(v.challanIdParam), asyncHandler(c.get));
challanRouter.post('/:id/dispatch', P('inventory:write'), validate(v.challanIdParam), asyncHandler(c.dispatch));
challanRouter.post('/:id/receive', P('inventory:write'), validate(v.challanIdParam), asyncHandler(c.receive));
challanRouter.post('/:id/settle', P('inventory:write'), validate(v.challanIdParam), asyncHandler(c.settle));

export default challanRouter;
